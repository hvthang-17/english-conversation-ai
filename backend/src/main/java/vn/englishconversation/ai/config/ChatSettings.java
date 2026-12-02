package vn.englishconversation.ai.config;

import java.math.BigDecimal;
import java.util.Locale;
import vn.englishconversation.config.features.FeatureEnabled;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
@FeatureEnabled(FeatureEnabled.Feature.CORE)
public class ChatSettings {
    public final boolean enabled;
    public final String provider, apiKey, model, audioModel, fingerprintSecret, pricingReference;
    public final int timeoutSeconds,
            leaseSeconds,
            maxAttempts,
            inputLimit,
            outputLimit,
            contextLimit,
            maxOutputTokens,
            userRpm,
            globalRpm,
            globalConcurrent,
            totalAttemptLimit;
    public final BigDecimal inputPrice, outputPrice;

    public ChatSettings(Environment e) {
        enabled = e.getProperty("app.gemini.enabled", Boolean.class, false);
        provider = e.getProperty("app.ai.provider", "gemini").trim().toLowerCase(Locale.ROOT);
        if ("groq".equals(provider)) {
            apiKey = firstNonBlank(e.getProperty("GROQ_API_KEY", ""), e.getProperty("GEMINI_API_KEY", ""));
            model = firstNonBlank(e.getProperty("GROQ_CHAT_MODEL", ""), e.getProperty("GEMINI_CHAT_MODEL", ""));
            audioModel = firstNonBlank(e.getProperty("GROQ_AUDIO_MODEL", ""), "whisper-large-v3-turbo");
        } else {
            apiKey = e.getProperty("GEMINI_API_KEY", "");
            model = e.getProperty("GEMINI_CHAT_MODEL", "");
            audioModel = "";
        }
        fingerprintSecret = e.getProperty("CHAT_FINGERPRINT_SECRET", "");
        timeoutSeconds = number(e, "timeout-seconds", 30, 1, 60);
        leaseSeconds = timeoutSeconds + 30;
        maxAttempts = number(e, "max-attempts", 2, 1, 2);
        inputLimit = number(e, "input-limit", 1000, 1, 1000);
        outputLimit = number(e, "output-limit", 2000, 1, 4000);
        contextLimit = number(e, "context-limit", 80000, 1000, 100000);
        maxOutputTokens = number(e, "max-output-tokens", 512, 64, 1024);
        userRpm = number(e, "user-rpm", 6, 1, 60);
        globalRpm = number(e, "global-rpm", 10, 1, 60);
        globalConcurrent = number(e, "global-concurrent", 2, 1, 4);
        totalAttemptLimit = number(e, "total-attempt-limit", 0, 0, 1000000);
        pricingReference = e.getProperty("app.chat.pricing-reference", "");
        inputPrice = e.getProperty("app.chat.input-usd-per-million", BigDecimal.class);
        outputPrice = e.getProperty("app.chat.output-usd-per-million", BigDecimal.class);
        if (enabled && (!model.matches("[a-zA-Z0-9._/-]{1,120}") || apiKey.isBlank()))
            throw new IllegalStateException(
                    "AI provider enabled but model/key configuration is missing or invalid");
    }

    private static String firstNonBlank(String primary, String fallback) {
        return primary != null && !primary.isBlank() ? primary : (fallback != null ? fallback : "");
    }

    private int number(Environment e, String name, int fallback, int min, int max) {
        int v = e.getProperty("app.chat." + name, Integer.class, fallback);
        if (v < min || v > max)
            throw new IllegalStateException("Invalid chat setting: " + name);
        return v;
    }

    public boolean fingerprintsReady() {
        return fingerprintSecret.length() >= 32;
    }
}
