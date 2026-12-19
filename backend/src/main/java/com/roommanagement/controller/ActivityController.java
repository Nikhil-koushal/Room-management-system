package com.roommanagement.controller;

import com.roommanagement.dto.ActivityItemResponse;
import com.roommanagement.service.ActivityService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/activities")
public class ActivityController {

    private final ActivityService service;

    public ActivityController(ActivityService service) {
        this.service = service;
    }

    @GetMapping
    public List<ActivityItemResponse> list(
            @RequestParam(required = false) String type,
            Principal principal
    ) {
        return service.listActivities(principal.getName(), type);
    }
}
