#include "kmv_frame_forwarding.h"

/* Swift cannot import the SDK event's 16 KiB fixed-size C array. */
static inline const char *kmv_app_cast_event_text(const kmv_frame_forwarding_event *event) {
    return event->text;
}
