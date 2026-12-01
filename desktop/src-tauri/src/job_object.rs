
#![allow(non_snake_case, non_camel_case_types)]

use std::os::windows::io::RawHandle;

const JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE: u32 = 0x0000_2000;
const JOB_OBJECT_INFO_CLASS_EXTENDED_LIMIT: i32 = 9;

#[repr(C)]
#[derive(Clone, Copy)]
struct JOBOBJECT_BASIC_LIMIT_INFORMATION {
    PerProcessUserTimeLimit: i64,
    PerJobUserTimeLimit: i64,
    LimitFlags: u32,
    MinimumWorkingSetSize: usize,
    MaximumWorkingSetSize: usize,
    ActiveProcessLimit: u32,
    Affinity: usize,
    PriorityClass: u32,
    SchedulingClass: u32,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct IO_COUNTERS {
    ReadOperationCount: u64,
    WriteOperationCount: u64,
    OtherOperationCount: u64,
    ReadTransferCount: u64,
    WriteTransferCount: u64,
    OtherTransferCount: u64,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
    BasicLimitInformation: JOBOBJECT_BASIC_LIMIT_INFORMATION,
    IoInfo: IO_COUNTERS,
    ProcessMemoryLimit: usize,
    JobMemoryLimit: usize,
    PeakProcessMemoryUsed: usize,
    PeakJobMemoryUsed: usize,
}

extern "system" {
    fn CreateJobObjectW(lpJobAttributes: *mut core::ffi::c_void, lpName: *const u16) -> RawHandle;
    fn SetInformationJobObject(
        hJob: RawHandle,
        JobObjectInformationClass: i32,
        lpJobObjectInformation: *const core::ffi::c_void,
        cbJobObjectInformationLength: u32,
    ) -> i32;
    fn AssignProcessToJobObject(hJob: RawHandle, hProcess: RawHandle) -> i32;
    fn CloseHandle(hObject: RawHandle) -> i32;
}

pub struct JobGuard {
    handle: RawHandle,
}

impl JobGuard {
    pub fn assign(child_handle: std::io::Result<RawHandle>) -> Result<JobGuard, String> {
        let h_process =
            child_handle.map_err(|e| format!("بازکردن هندل پروسهٔ کودک ناموفق بود: {e}"))?;
        unsafe {
            let job = CreateJobObjectW(std::ptr::null_mut(), std::ptr::null());
            if job.is_null() {
                return Err("ساخت Job Object ناموفق بود (kernel32)".to_string());
            }
            let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if SetInformationJobObject(
                job,
                JOB_OBJECT_INFO_CLASS_EXTENDED_LIMIT,
                &info as *const _ as *const core::ffi::c_void,
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            ) == 0
            {
                let _ = CloseHandle(job);
                return Err("تنظیم KILL_ON_JOB_CLOSE روی Job ناموفق بود".to_string());
            }
            if AssignProcessToJobObject(job, h_process) == 0 {
                let _ = CloseHandle(job);
                return Err(
                    "انتساب پروسهٔ کودک به Job ناموفق بود (Job والد سخت‌گیر یا هندل بی‌دسترسی؟)"
                        .to_string(),
                );
            }
            Ok(JobGuard { handle: job })
        }
    }
}

impl Drop for JobGuard {
    fn drop(&mut self) {
        if !self.handle.is_null() {
            unsafe {
                let _ = CloseHandle(self.handle);
            }
            self.handle = std::ptr::null_mut();
        }
    }
}

unsafe impl Send for JobGuard {}

