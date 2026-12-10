package vn.englishconversation.auth;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import vn.englishconversation.admin.repository.AdminAudit;
import vn.englishconversation.auth.service.AccountLifecycleService;
import vn.englishconversation.auth.service.AccountService;
import vn.englishconversation.common.exception.ApiException;
import vn.englishconversation.profile.service.ProfileService;
import vn.englishconversation.user.entity.UserAccount;
import vn.englishconversation.user.repository.UserRepository;

class LoginReservationTest {
  @Test void rateLimitIsCheckedBeforeCallingPasswordVerification() {
    var accounts = mock(AccountService.class);
    var limiter = mock(vn.englishconversation.auth.service.AccountRateLimiter.class);
    var context = mock(org.springframework.security.web.context.SecurityContextRepository.class);
    var strategy = mock(org.springframework.security.web.authentication.session.SessionAuthenticationStrategy.class);
    var request = new org.springframework.mock.web.MockHttpServletRequest();
    request.setRemoteAddr("127.0.0.1");
    doThrow(new ApiException(429, "RATE_LIMITED", "fixture")).when(limiter).check("login-ip:127.0.0.1", 120, 0);
    var controller = new vn.englishconversation.auth.controller.AuthController(accounts, limiter, context, strategy);
    var credentials = new vn.englishconversation.auth.dto.CredentialsRequest("learner@example.test", "synthetic");
    assertEquals("RATE_LIMITED", assertThrows(ApiException.class, () -> controller.login(credentials,
        request, new org.springframework.mock.web.MockHttpServletResponse())).code);
    verifyNoInteractions(accounts, context, strategy);
  }

  @Test void verifiesVersionAndAccountStateAfterRunningPasswordCheckWithoutWriteLock() {
    var users = mock(UserRepository.class);
    var encoder = mock(PasswordEncoder.class);
    var manager = mock(PlatformTransactionManager.class);
    when(manager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
    when(encoder.encode(anyString())).thenReturn("dummy");
    var service = new AccountService(users, encoder, mock(JdbcIndexedSessionRepository.class), mock(ProfileService.class),
        mock(AdminAudit.class), mock(AccountLifecycleService.class), manager);
    var projection = mock(UserRepository.LoginSnapshot.class);
    when(projection.getId()).thenReturn(1L);
    when(projection.getSecurityVersion()).thenReturn(8L);
    when(projection.getPasswordHash()).thenReturn("before-change");
    when(users.findLoginSnapshot("learner@example.test")).thenReturn(Optional.of(projection));
    var locked = new UserAccount();
    locked.id = 1L;
    locked.status = "ACTIVE";
    locked.role = "LEARNER";
    locked.passwordHash = "before-change";
    locked.securityVersion = 8;
    when(users.lockById(1L)).thenReturn(Optional.of(locked));
    when(encoder.matches("synthetic", "before-change")).thenAnswer(call -> {
      verify(users, never()).lockById(anyLong());
      verifyNoInteractions(manager);
      locked.securityVersion++;
      return true;
    });
    assertThrows(ApiException.class, () -> service.login("learner@example.test", "synthetic", auth -> fail("stale login issued")));
    assertNull(locked.lastLoginAt);
  }
}
