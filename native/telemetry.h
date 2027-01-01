#ifndef AERIS_TELEMETRY_H
#define AERIS_TELEMETRY_H
#include <stdint.h>
#include <stddef.h>

enum { FRAME_SIZE = 86 };
typedef struct {
    int16_t height, north, east, down, pitch, roll, yaw;
} Sample;

static int16_t signed16(const unsigned char *p) {
    return (int16_t)(p[0] | p[1] << 8);
}

static unsigned checksum(const unsigned char *data, size_t count, unsigned state, unsigned polynomial) {
    for (size_t i = 0; i < count; ++i) {
        state ^= data[i];
        for (int bit = 0; bit < 8; ++bit) {
            unsigned odd = state & 1;
            state >>= 1;
            if (odd) state ^= polynomial;
        }
    }
    return state;
}

// Only the unencrypted general OSD report observed on Avata 2.
// Exclude geographic coordinates, identifiers, flags and unverified battery data.
static int decode(const unsigned char *p, size_t size, Sample *out) {
    if (size != FRAME_SIZE || p[0] != 0x55 || p[1] != FRAME_SIZE || p[2] != 4 ||
        (p[4] & 31) != 3 || (p[8] & 7) != 0 || p[9] != 3 || p[10] != 0x43) return 0;
    if (checksum(p, 3, 0x77, 0x8c) != p[3] ||
        checksum(p, size-2, 0x3692, 0x8408) != (unsigned)(p[size-2] | p[size-1] << 8)) return 0;

    const unsigned char *v = p + 11 + 16;
    Sample s = { signed16(v), signed16(v+2), signed16(v+4), signed16(v+6),
                 signed16(v+8), signed16(v+10), signed16(v+12) };
    if (s.pitch < -1800 || s.pitch > 1800 || s.roll < -1800 || s.roll > 1800 ||
        s.yaw < -3600 || s.yaw > 3600) return 0;
    *out = s;
    return 1;
}
#endif
