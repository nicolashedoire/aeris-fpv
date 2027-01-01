#ifndef AERIS_PROFILE_H
#define AERIS_PROFILE_H
#include <string.h>
#include <strings.h>

enum usb_profile { UNKNOWN_PROFILE, AIRCRAFT, HEADSET };

static int product_matches(const char *product, const char *profile) {
    size_t n = strlen(profile);
    return strncasecmp(product, profile, n) == 0 && (product[n] == '-' || product[n] == 0);
}

// A product string may contain a serial suffix. Never print or persist it.
static enum usb_profile product_profile(const char *product) {
    if (product_matches(product, "e3t") || product_matches(product, "Avata2")) return AIRCRAFT;
    if (product_matches(product, "Goggles3")) return HEADSET;
    return UNKNOWN_PROFILE;
}
#endif
