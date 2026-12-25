#pragma once
#include "transport.h"
typedef struct kmv_frame_forwarding_client kmv_frame_forwarding_client;
typedef struct kmv_frame_forwarding_surface kmv_frame_forwarding_surface;
typedef struct kmv_frame_forwarding_event { int kind; char text[KMV_FRAME_FORWARDING_TEXT_CAPACITY]; } kmv_frame_forwarding_event;
kmv_frame_forwarding_client* kmv_frame_forwarding_connect(const char* tx, char* error, size_t error_size);
typedef struct kmv_frame_forwarding_connect_options {
  void* device;
  uint32_t timeout_ms;
  void* cancellation_context;
  int (*cancelled)(void*);
} kmv_frame_forwarding_connect_options;
kmv_frame_forwarding_client* kmv_frame_forwarding_connect_with_options(const char* tx,
  const kmv_frame_forwarding_connect_options* options, char* error, size_t error_size);
kmv_frame_forwarding_surface* kmv_frame_forwarding_acquire(kmv_frame_forwarding_client* client, uint32_t width, uint32_t height);
int kmv_frame_forwarding_write_bgra(kmv_frame_forwarding_surface* surface, const void* pixels, size_t stride);
int kmv_frame_forwarding_submit(kmv_frame_forwarding_client* client, kmv_frame_forwarding_surface* surface, uint64_t frame_id, const char* metadata_json);
int kmv_frame_forwarding_trim(kmv_frame_forwarding_client* client);
int kmv_frame_forwarding_poll(kmv_frame_forwarding_client* client, uint32_t timeout_ms, kmv_frame_forwarding_event* event);
int kmv_frame_forwarding_send(kmv_frame_forwarding_client* client, const char* json);
void kmv_frame_forwarding_close(kmv_frame_forwarding_client* client);
