package com.dangsanchaek.infra.mail;

/** 메일 발송. 보내지 못하면 EMAIL_SEND_FAILED. */
public interface EmailSender {

    void send(String to, String subject, String html);
}
