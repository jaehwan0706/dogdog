package com.dangsanchaek.dog.service;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.dog.domain.Dog;
import com.dangsanchaek.dog.dto.DogDtos.DogCreateRequest;
import com.dangsanchaek.dog.dto.DogDtos.DogResponse;
import com.dangsanchaek.dog.dto.DogDtos.DogUpdateRequest;
import com.dangsanchaek.dog.repository.DogRepository;
import com.dangsanchaek.infra.service.FileStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DogService {

    private static final int MAX_DOGS_PER_USER = 10;
    private static final String IMAGE_DIRECTORY = "dog-profiles";

    private final DogRepository dogRepository;
    private final UserReader userReader;
    private final FileStorage fileStorage;

    @Transactional
    public DogResponse create(Long userId, DogCreateRequest request, MultipartFile image) {
        User owner = userReader.getActiveUser(userId);
        if (dogRepository.countByOwnerId(userId) >= MAX_DOGS_PER_USER) {
            throw new BusinessException(ErrorCode.DOG_LIMIT_EXCEEDED);
        }
        Dog dog = Dog.builder()
                .owner(owner)
                .name(request.name().strip())
                .breed(request.breed())
                .gender(request.gender())
                .birthDate(request.birthDate())
                .weightKg(request.weightKg())
                .neutered(request.neutered())
                .profileImageUrl(request.profileImageUrl())
                .build();
        if (image != null) dog.changeProfileImage(null, savePhoto(image));
        return toResponse(dogRepository.saveAndFlush(dog));
    }

    @Transactional(readOnly = true)
    public List<DogResponse> getMyDogs(Long userId) {
        return dogRepository.findAllByOwnerIdOrderByIdAsc(userId).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public DogResponse get(Long userId, Long dogId) {
        return toResponse(getOwnedDog(userId, dogId));
    }

    @Transactional
    public DogResponse update(Long userId, Long dogId, DogUpdateRequest request, MultipartFile image) {
        Dog dog = getOwnedDogForUpdate(userId, dogId);
        if (request.name() != null) dog.changeName(request.name().strip());
        if (request.breed() != null) dog.changeBreed(request.breed());
        if (request.gender() != null) dog.changeGender(request.gender());
        if (request.birthDate() != null) dog.changeBirthDate(request.birthDate());
        if (request.weightKg() != null) dog.changeWeightKg(request.weightKg());
        if (request.neutered() != null) dog.changeNeutered(request.neutered());
        if (image != null || request.profileImageUrl() != null) {
            String previousKey = dog.getProfileImageKey();
            if (image != null) {
                dog.changeProfileImage(null, savePhoto(image));
            } else {
                dog.changeProfileImage(request.profileImageUrl().isBlank() ? null : request.profileImageUrl(), null);
            }
            deletePhotoAfterCommit(previousKey);
        }
        dogRepository.flush();
        return toResponse(dog);
    }

    @Transactional
    public void delete(Long userId, Long dogId) {
        Dog dog = getOwnedDogForUpdate(userId, dogId);
        dogRepository.delete(dog);
        deletePhotoAfterCommit(dog.getProfileImageKey());
    }

    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        dogRepository.findAllByOwnerIdForUpdate(event.userId())
                .forEach(dog -> deletePhotoAfterCommit(dog.getProfileImageKey()));
        dogRepository.deleteAllByOwnerId(event.userId());
    }

    private DogResponse toResponse(Dog dog) {
        String key = dog.getProfileImageKey();
        return DogResponse.from(dog, key == null ? dog.getProfileImageUrl() : fileStorage.signedUrl(key));
    }

    private String savePhoto(MultipartFile image) {
        String key = fileStorage.saveImage(IMAGE_DIRECTORY, image);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) fileStorage.delete(key);
            }
        });
        return key;
    }

    private void deletePhotoAfterCommit(String key) {
        if (key == null) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                fileStorage.delete(key);
            }
        });
    }

    private Dog getOwnedDogForUpdate(Long userId, Long dogId) {
        return dogRepository.findOwnedForUpdate(userId, dogId)
                .orElseThrow(() -> new BusinessException(ErrorCode.DOG_NOT_FOUND));
    }

    /** 다른 사람의 반려견은 존재 여부도 노출하지 않도록 404 로 응답한다. */
    private Dog getOwnedDog(Long userId, Long dogId) {
        return dogRepository.findById(dogId)
                .filter(dog -> dog.isOwnedBy(userId))
                .orElseThrow(() -> new BusinessException(ErrorCode.DOG_NOT_FOUND));
    }
}
