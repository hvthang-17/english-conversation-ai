package vn.englishconversation.common.exception;

public class ApiException extends RuntimeException {
  public final int status;
  public final String code;
  public final Integer retryAfterSeconds;

  public ApiException(int status, String code, String message) {
    this(status, code, message, status == 429 ? 60 : null);
  }

  public ApiException(int status, String code, String message, Integer retryAfterSeconds) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
