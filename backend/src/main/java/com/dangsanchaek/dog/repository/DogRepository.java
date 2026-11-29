package com.dangsanchaek.dog.repository;

import com.dangsanchaek.dog.domain.Dog;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface DogRepository extends JpaRepository<Dog, Long> {

    List<Dog> findAllByOwnerIdOrderByIdAsc(Long ownerId);

    long countByOwnerId(Long ownerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Dog d where d.id = :dogId and d.owner.id = :ownerId")
    Optional<Dog> findOwnedForUpdate(Long ownerId, Long dogId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Dog d where d.owner.id = :ownerId order by d.id")
    List<Dog> findAllByOwnerIdForUpdate(Long ownerId);

    @Modifying
    @Query("delete from Dog d where d.owner.id = :ownerId")
    int deleteAllByOwnerId(Long ownerId);
}
