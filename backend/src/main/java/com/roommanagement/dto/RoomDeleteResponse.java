package com.roommanagement.dto;

public record RoomDeleteResponse(
        boolean archived,
        String message
) {}
