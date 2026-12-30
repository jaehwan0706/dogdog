package com.dangsanchaek.infra.mail;

/** 메일 발송. 보내지 못하면 EMAIL_SEND_FAILED. */
public interface EmailSender {

    /** 메일을 보낼 설정이 되어 있는지 */
    boolean configured();

    void send(String to, String subject, String html);
}
