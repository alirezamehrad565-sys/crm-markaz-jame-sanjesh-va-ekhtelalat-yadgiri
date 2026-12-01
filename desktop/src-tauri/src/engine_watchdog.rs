
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WatchdogPolicy {
    pub backoffs_ms: [u64; 3],
    pub max_attempts: u32,
    pub window_ms: u64,
}

impl Default for WatchdogPolicy {
    fn default() -> Self {
        Self { backoffs_ms: [2_000, 5_000, 10_000], max_attempts: 3, window_ms: 10 * 60_000 }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RestartRecord {
    pub exit_at_ms: u64,
    pub delay_ms: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WatchdogAction {
    Restart(u64),
    GiveUp,
    ResetWindow,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum WatchdogEvent {
    Restarting { attempt: u32, delay_ms: u64 },
    Restored,
    Down { attempts: u32 },
    Degraded { fails: u32 },
    DegradedRecovered,
}

pub fn next_action(history: &[RestartRecord], now_ms: u64, exit_at_ms: u64) -> WatchdogAction {
    let policy = WatchdogPolicy::default();
    let Some(first) = history.iter().map(|r| r.exit_at_ms).min() else {
        return WatchdogAction::Restart(policy.backoffs_ms[0]);
    };
    if now_ms.saturating_sub(first) > policy.window_ms
        || exit_at_ms.saturating_sub(first) > policy.window_ms
    {
        return WatchdogAction::ResetWindow;
    }
    if history.len() as u32 >= policy.max_attempts {
        return WatchdogAction::GiveUp;
    }
    let idx = history.len().min(policy.backoffs_ms.len() - 1);
    WatchdogAction::Restart(policy.backoffs_ms[idx])
}

pub fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(exit_at_ms: u64, delay_ms: u64) -> RestartRecord {
        RestartRecord { exit_at_ms, delay_ms }
    }

    #[test]
    fn no_history_starts_with_smallest_backoff() {
        assert_eq!(next_action(&[], 1_000, 1_000), WatchdogAction::Restart(2_000));
    }

    #[test]
    fn backoff_sequence_is_2_5_10_seconds() {
        let h1 = vec![record(0, 2_000)];
        assert_eq!(next_action(&h1, 5_000, 5_000), WatchdogAction::Restart(5_000));
        let h2 = vec![record(0, 2_000), record(5_000, 5_000)];
        assert_eq!(next_action(&h2, 9_000, 9_000), WatchdogAction::Restart(10_000));
    }

    #[test]
    fn three_fast_crashes_fourth_gives_up() {
        let history = vec![record(0, 2_000), record(1_000, 5_000), record(2_000, 10_000)];
        assert_eq!(next_action(&history, 3_000, 3_000), WatchdogAction::GiveUp);
    }

    #[test]
    fn crash_11min_after_first_resets_window() {
        let history = vec![record(0, 2_000), record(60_000, 5_000), record(120_000, 10_000)];
        let action = next_action(&history, 660_000, 660_000);
        assert_eq!(action, WatchdogAction::ResetWindow);
        assert_eq!(next_action(&[], 660_000, 660_000), WatchdogAction::Restart(2_000));
    }

    #[test]
    fn window_boundary_exact_is_still_inside() {
        let history = vec![record(0, 2_000), record(1_000, 5_000), record(2_000, 10_000)];
        assert_eq!(next_action(&history, 600_000, 600_000), WatchdogAction::GiveUp);
    }

    #[test]
    fn reset_wins_over_give_up() {
        let history = vec![record(0, 2_000), record(1_000, 5_000), record(2_000, 10_000)];
        assert_ne!(next_action(&history, 700_000, 700_000), WatchdogAction::GiveUp);
    }

    #[test]
    fn stale_decision_time_also_elapses_window() {
        let history = vec![record(0, 2_000)];
        assert_eq!(next_action(&history, 660_000, 5_000), WatchdogAction::ResetWindow);
    }
}
