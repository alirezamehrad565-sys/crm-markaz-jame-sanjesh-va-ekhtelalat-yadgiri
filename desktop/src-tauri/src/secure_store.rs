
use keyring::Entry;

const SERVICE: &str = "center-desktop-cloud-conn";

const ALLOWED_KEYS: [&str; 2] = ["node_key", "cf_token"];

fn entry(key: &str) -> Result<Entry, String> {
    if !ALLOWED_KEYS.contains(&key) {
        return Err(format!("کلید مجاز نیست: {key}"));
    }
    Entry::new(SERVICE, key).map_err(|e| format!("دسترسی به مخزن امن ممکن نشد: {e}"))
}

#[tauri::command]
pub fn desktop_secure_store(
    action: String,
    key: String,
    value: Option<String>,
) -> Result<Option<String>, String> {
    match action.as_str() {
        "get" => match entry(&key)?.get_password() {
            Ok(v) => Ok(Some(v)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("خواندن راز ممکن نشد: {e}")),
        },
        "set" => {
            let v = value.ok_or_else(|| "مقدار راز خالی است.".to_string())?;
            if v.trim().is_empty() {
                return Err("مقدار راز خالی است.".to_string());
            }
            entry(&key)?
                .set_password(v.trim())
                .map_err(|e| format!("ذخیرهٔ راز ممکن نشد: {e}"))?;
            Ok(None)
        }
        "delete" => match entry(&key)?.delete_credential() {
            Ok(()) => Ok(None),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("حذف راز ممکن نشد: {e}")),
        },
        other => Err(format!("کنش ناشناخته: {other}")),
    }
}
