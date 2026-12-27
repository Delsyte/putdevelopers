package __PACKAGE__;

import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.startapp.sdk.adsbase.Ad;
import com.startapp.sdk.adsbase.StartAppAd;
import com.startapp.sdk.adsbase.StartAppSDK;
import com.startapp.sdk.adsbase.adlisteners.AdDisplayListener;
import com.startapp.sdk.adsbase.adlisteners.AdEventListener;
import com.startapp.sdk.adsbase.adlisteners.VideoListener;

/** Bridge between the game and the Start.io ad SDK: full-screen and rewarded ads. */
@CapacitorPlugin(name = "Startio")
public class StartioPlugin extends Plugin {
    private static final long LOAD_TIMEOUT_MS = 10000;
    private final Handler main = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void configure(PluginCall call) {
        StartAppSDK.setTestAdsEnabled(call.getBoolean("test", true));
        StartAppSDK.setUserConsent(getContext(), "pas", System.currentTimeMillis(), call.getBoolean("consent", false));
        call.resolve();
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        show(call, false);
    }

    @PluginMethod
    public void showRewarded(PluginCall call) {
        show(call, true);
    }

    private static String reason(Ad ad) {
        String text = ad == null ? null : ad.getErrorMessage();
        return text == null || text.isEmpty() ? "tanpa keterangan" : text;
    }

    /** Loads one ad, shows it, and answers exactly once when it is gone. */
    private void show(final PluginCall call, final boolean rewarded) {
        main.post(() -> {
            final StartAppAd ad = new StartAppAd(getActivity());
            final boolean[] done = { false };
            final boolean[] earned = { false };
            // Why nothing was shown, handed back to the game for its ad status screen.
            final String[] problem = { "" };
            final Runnable finish = () -> {
                if (done[0]) return;
                done[0] = true;
                JSObject result = new JSObject();
                result.put("rewarded", earned[0]);
                result.put("error", problem[0]);
                call.resolve(result);
            };
            final Runnable timeout = () -> {
                problem[0] = "Tidak ada jawaban dari Start.io dalam 10 detik";
                finish.run();
            };
            main.postDelayed(timeout, LOAD_TIMEOUT_MS);

            AdEventListener loaded = new AdEventListener() {
                @Override
                public void onReceiveAd(Ad received) {
                    main.post(() -> {
                        // Too late: the game has already moved on.
                        if (done[0]) return;
                        main.removeCallbacks(timeout);
                        if (rewarded) {
                            ad.setVideoListener(new VideoListener() {
                                @Override
                                public void onVideoCompleted() {
                                    earned[0] = true;
                                }
                            });
                        }
                        ad.showAd(new AdDisplayListener() {
                            @Override
                            public void adHidden(Ad a) {
                                // The "completed" signal can arrive just after the ad closes.
                                main.postDelayed(finish, 400);
                            }

                            @Override
                            public void adDisplayed(Ad a) {}

                            @Override
                            public void adClicked(Ad a) {}

                            @Override
                            public void adNotDisplayed(Ad a) {
                                problem[0] = "Iklan termuat tapi gagal tampil: " + reason(a);
                                main.post(finish);
                            }
                        });
                    });
                }

                @Override
                public void onFailedToReceiveAd(Ad failed) {
                    main.removeCallbacks(timeout);
                    problem[0] = "Gagal memuat: " + reason(failed);
                    main.post(finish);
                }
            };
            if (rewarded) ad.loadAd(StartAppAd.AdMode.REWARDED_VIDEO, loaded);
            else ad.loadAd(loaded);
        });
    }
}
