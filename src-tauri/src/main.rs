#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use tauri::{menu::{Menu, MenuItem}, tray::TrayIconBuilder, Emitter, Manager};

use std::sync::atomic::{AtomicBool, Ordering};
static ORB_PRESSED: AtomicBool = AtomicBool::new(false);

#[tauri::command]
async fn press_orb(window: tauri::WebviewWindow, x: f64, y: f64) -> Result<(), String> {
    if window.label() != "main" || !(0.0..=1.0).contains(&x) || !(0.0..=1.0).contains(&y) { return Err("invalid orb press".into()); }
    #[cfg(not(windows))]
    return window.start_dragging().map_err(|e| e.to_string());
    #[cfg(windows)]
    tauri::async_runtime::spawn_blocking(move || {
        use windows_sys::Win32::UI::{Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON}, WindowsAndMessaging::{GetSystemMetrics, SM_SWAPBUTTON}};
        if ORB_PRESSED.swap(true, Ordering::SeqCst) { return Ok(()); }
        let result = (|| -> Result<(), String> {
            let size = window.inner_size().map_err(|e| e.to_string())?;
            let origin = window.inner_position().map_err(|e| e.to_string())?;
            let anchor = (origin.x as f64 + x * size.width as f64, origin.y as f64 + y * size.height as f64);
            let threshold = 5.0 * window.scale_factor().map_err(|e| e.to_string())?;
            let button = if unsafe { GetSystemMetrics(SM_SWAPBUTTON) } == 0 { VK_LBUTTON } else { VK_RBUTTON };
            let mut dragged = false;
            loop {
                let p = window.cursor_position().map_err(|e| e.to_string())?;
                let down = unsafe { GetAsyncKeyState(button as i32) } < 0;
                dragged |= (p.x-anchor.0).hypot(p.y-anchor.1) >= threshold;
                if dragged {
                    let size = window.inner_size().map_err(|e| e.to_string())?;
                    let pos = tauri::PhysicalPosition::new((p.x-x*size.width as f64).round() as i32, (p.y-y*size.height as f64).round() as i32);
                    if window.outer_position().map_err(|e| e.to_string())? != pos { window.set_position(pos).map_err(|e| e.to_string())?; }
                }
                if !down { break; }
                std::thread::sleep(std::time::Duration::from_millis(12));
            }
            if !dragged { open_panel(window)?; }
            Ok(())
        })();
        ORB_PRESSED.store(false, Ordering::SeqCst);
        result
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn open_panel(window: tauri::WebviewWindow) -> Result<(), String> {
    if window.label() != "main" { return Err("仅悬浮球可打开面板".into()); }
    let panel = window.get_webview_window("panel").ok_or("面板不可用")?;
    let show = || -> tauri::Result<()> {
        if !panel.is_visible()? {
            if let Some(monitor) = window.current_monitor()? {
                let area = monitor.work_area();
                let origin = window.outer_position()?;
                let right = origin.x + window.outer_size()?.width as i32;
                let size = panel.outer_size()?;
                let max_x = area.position.x + area.size.width as i32 - size.width as i32;
                let max_y = area.position.y + area.size.height as i32 - size.height as i32;
                let x = if right <= max_x { right } else { origin.x - size.width as i32 };
                panel.set_position(tauri::PhysicalPosition::new(x.clamp(area.position.x,max_x.max(area.position.x)), origin.y.clamp(area.position.y,max_y.max(area.position.y))))?;
            }
            panel.show()?;
        }
        panel.unminimize()?;
        panel.set_focus()
    };
    show().map_err(|e| e.to_string())
}

#[tauri::command]
fn panel_action(window: tauri::WebviewWindow, action: String) -> Result<(), String> {
    if window.label() != "panel" { return Err("仅功能面板可操作".into()); }
    match action.as_str() {
        "fairy" | "youkai" => window.emit_to("main", "character-change", &action),
        "blink" => window.emit_to("main", "blink-now", ()),
        _ => return Err("未知操作".into()),
    }.map_err(|e| e.to_string())
}

fn main() {
    let initial = std::env::args().find_map(|arg| match arg.as_str() {
        "--character=youkai" => Some("youkai"),
        "--character=fairy" => Some("fairy"),
        _ => None,
    });
    tauri::Builder::default().invoke_handler(tauri::generate_handler![press_orb, open_panel, panel_action])
    .on_window_event(|win, event| {
        if win.label()=="panel" {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event { api.prevent_close(); let _ = win.hide(); }
        }
    }).on_page_load(move |webview, payload| {
        if webview.label()=="main" && matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
            if let Some(name) = initial { let _ = webview.eval(format!("select('{name}')")); }
        }
    }).setup(|app| {
        let quit = MenuItem::with_id(app, "quit", "退出悬浮球", true, None::<&str>)?;
        let fairy = MenuItem::with_id(app, "fairy", "fairy · 蓝色圆形高光", true, None::<&str>)?;
        let youkai = MenuItem::with_id(app, "youkai", "youkai · 绯红月牙", true, None::<&str>)?;
        let menu = Menu::with_items(app, &[&fairy, &youkai, &quit])?;
        TrayIconBuilder::new().tooltip("Floating Ball · 悬浮球").menu(&menu)
            .icon(app.default_window_icon().expect("embedded app icon").clone())
            .on_menu_event(|app, event| match event.id.as_ref() {
                "quit" => app.exit(0),
                name @ ("fairy" | "youkai") => { if let Err(err) = app.emit_to("main", "character-change", name) { eprintln!("character selection: {err}"); } },
                _ => (),
            })
            .build(app)?;
        let w = app.get_webview_window("main").expect("configured window");
        // CSS pointer-events does not pass input to *other* applications. Poll
        // screen coordinates even while the webview is ignoring mouse events.
        std::thread::spawn(move || {
            let mut ignored = false;
            let mut previous_gaze = None;
            let mut last_sent = std::time::Instant::now();
            loop {
                let Ok(p) = w.cursor_position() else { break };
                let Ok(origin) = w.inner_position() else { break };
                let Ok(size) = w.inner_size() else { break };
                let radius = size.width.min(size.height) as f64 / 3.0;
                let dx = p.x - origin.x as f64 - size.width as f64 / 2.0;
                let dy = p.y - origin.y as f64 - size.height as f64 / 2.0;
                let distance = dx.hypot(dy);
                let outside = distance > radius && !ORB_PRESSED.load(Ordering::SeqCst);
                // Share only the bounded direction, never absolute desktop coordinates.
                let denom = distance.hypot((radius * 1.8).max(1.0));
                let gaze = [(100.0 * dx / denom).round() as i16, (100.0 * dy / denom).round() as i16];
                if previous_gaze != Some(gaze) || last_sent.elapsed().as_secs() >= 2 {
                    let _ = w.emit_to("main", "orb-gaze", gaze);
                    previous_gaze = Some(gaze);
                    last_sent = std::time::Instant::now();
                }
                if ignored != outside && w.set_ignore_cursor_events(outside).is_ok() { ignored = outside; }
                std::thread::sleep(std::time::Duration::from_millis(24));
            }
        });
        Ok(())
    }).run(tauri::generate_context!()).expect("could not run floating ball");
}
