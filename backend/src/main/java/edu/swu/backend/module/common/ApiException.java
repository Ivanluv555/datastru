package edu.swu.backend.module.common;

import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {
    public final HttpStatus status;
    public final String code;
    public final String pointer;

    private ApiException(HttpStatus status, String code, String pointer, String detail) {
        super(detail);
        this.status = status;
        this.code = code;
        this.pointer = pointer;
    }

    public static ApiException invalid(String pointer, String detail) {
        return badRequest("INVALID_INPUT", pointer, detail);
    }

    public static ApiException badRequest(String code, String pointer, String detail) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, pointer, detail);
    }

    public static ApiException conflict(String code, String pointer, String detail) {
        return new ApiException(HttpStatus.CONFLICT, code, pointer, detail);
    }

    public static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", null, "找不到指定记录，请刷新清单。");
    }
}
