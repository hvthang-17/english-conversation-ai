package vn.englishconversation.ai.config;

import java.math.BigDecimal;
import vn.englishconversation.config.features.FeatureEnabled;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
@FeatureEnabled(FeatureEnabled.Feature.CORE)
public class ChatSettings {
    public final boolean enabled;
    public final String apiKey, model, coachModel, fingerprintSecret, pricingReference;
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
            coachUserRpm,
            coachGlobalRpm,
            coachGlobalConcurrent,
            explainUserRpm,
            explainGlobalRpm,
            explainGlobalConcurrent,
            totalAttemptLimit;
    public final BigDecimal inputPrice, outputPrice;

    public ChatSettings(Environment e) {
        enabled = e.getProperty("app.gemini.enabled", Boolean.class, false);
        apiKey = e.getProperty("GEMINI_API_KEY", "");
        model = e.getProperty("GEMINI_CHAT_MODEL", "");
        String coachOverride = e.getProperty("GEMINI_COACH_MODEL", "").strip();
        if (!coachOverride.isEmpty() && !coachOverride.matches("[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}"))
            throw new IllegalStateException("Invalid GEMINI_COACH_MODEL: expected a model ID");
        coachModel = coachOverride.isEmpty() ? model : coachOverride;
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
        coachUserRpm = number(e, "coach-user-rpm", 2, 1, 60);
        coachGlobalRpm = number(e, "coach-global-rpm", 4, 1, 60);
        coachGlobalConcurrent = number(e, "coach-global-concurrent", 1, 1, 4);
        explainUserRpm = number(e, "explain-user-rpm", 2, 1, 60);
        explainGlobalRpm = number(e, "explain-global-rpm", 4, 1, 60);
        explainGlobalConcurrent = number(e, "explain-global-concurrent", 1, 1, 4);
        totalAttemptLimit = number(e, "total-attempt-limit", 0, 0, 1000000);
        pricingReference = e.getProperty("app.chat.pricing-reference", "");
        inputPrice = e.getProperty("app.chat.input-usd-per-million", BigDecimal.class);
        outputPrice = e.getProperty("app.chat.output-usd-per-million", BigDecimal.class);
        if (enabled && (!model.matches("[a-zA-Z0-9._/-]{1,120}") || apiKey.isBlank()))
            throw new IllegalStateException(
                    "AI provider enabled but model/key configuration is missing or invalid");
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
