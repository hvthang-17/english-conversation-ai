package vn.englishconversation.user.repository;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import vn.englishconversation.config.features.FeatureEnabled;
import org.springframework.data.jpa.repository.*;
import vn.englishconversation.user.entity.UserAccount;

@FeatureEnabled(FeatureEnabled.Feature.CORE)
public interface UserRepository extends JpaRepository<UserAccount, Long> {
  Optional<UserAccount> findByEmail(String email);

  interface LoginSnapshot {
    Long getId();
    String getPasswordHash();
    long getSecurityVersion();
  }

  @Query("select u.id as id, u.passwordHash as passwordHash, u.securityVersion as securityVersion from UserAccount u where u.email = :email")
  Optional<LoginSnapshot> findLoginSnapshot(String email);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select u from UserAccount u where u.email = :email")
  Optional<UserAccount> lockByEmail(String email);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select u from UserAccount u where u.id = :id")
  Optional<UserAccount> lockById(Long id);

  boolean existsByRole(String role);
}
