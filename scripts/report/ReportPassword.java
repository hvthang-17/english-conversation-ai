import java.io.BufferedReader;
import java.io.InputStreamReader;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;

/** Local seed helper. Password arrives through stdin, never a command argument. */
class ReportPassword {
  public static void main(String[] args) throws Exception {
    var password = new BufferedReader(new InputStreamReader(System.in)).readLine();
    if (password == null || password.length() < 12 || password.length() > 64) {
      throw new IllegalArgumentException("Seed password must contain 12 to 64 characters");
    }
    System.out.print(Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8().encode(password));
  }
}
