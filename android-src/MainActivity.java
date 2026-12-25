package __PACKAGE__;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.startapp.sdk.adsbase.StartAppAd;
import com.startapp.sdk.adsbase.StartAppSDK;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(StartioPlugin.class);
        // Ads only appear where the game asks for them: no splash, return or automatic ads.
        StartAppSDK.init(this, "__STARTIO_APP_ID__", false);
        StartAppAd.disableSplash();
        StartAppAd.disableAutoInterstitial();
        super.onCreate(state);
    }
}
