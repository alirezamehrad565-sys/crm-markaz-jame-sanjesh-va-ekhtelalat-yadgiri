package ir.sdt144.center.therapist

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import ir.sdt144.center.therapist.ui.AppNav
import ir.sdt144.center.therapist.ui.OwnerGateRoot
import ir.sdt144.center.therapist.ui.TherapistTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val container = (application as App).container
        setContent {
            TherapistTheme {
                // اپ مستقل شخصی: تا ثبت‌نام تکمیل نشود، اپ باز نمی‌شود
                OwnerGateRoot(container) {
                    AppNav(container)
                }
            }
        }
    }
}
