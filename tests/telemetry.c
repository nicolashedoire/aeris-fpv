#include <assert.h>
#include <stdio.h>
#include "../native/telemetry.h"
#include "../native/profile.h"

int main(void) {
    assert(product_profile("e3t-example") == AIRCRAFT);
    assert(product_profile("AVATA2") == AIRCRAFT);
    assert(product_profile("Goggles3-example") == HEADSET);
    assert(product_profile("e3tX") == UNKNOWN_PROFILE);
    assert(product_profile("") == UNKNOWN_PROFILE);
    assert(product_profile("Goggles30") == UNKNOWN_PROFILE);
    puts("Profils USB hors ligne OK");
    unsigned char f[FRAME_SIZE] = {0x55, FRAME_SIZE, 4, 0, 3, 0, 0, 0, 0, 3, 0x43};
    Sample s;
    f[3] = checksum(f, 3, 0x77, 0x8c);
    f[27] = 45;
    f[35] = 9;
    f[37] = 0xf6;
    f[38] = 0xff;
    f[39] = 0x84;
    f[40] = 3;
    unsigned crc = checksum(f, FRAME_SIZE-2, 0x3692, 0x8408);
    f[84] = crc & 255;
    f[85] = crc >> 8;
    assert(decode(f, sizeof(f), &s));
    assert(s.height == 45 && s.pitch == 9 && s.roll == -10 && s.yaw == 900);
    for (int n=0; n<FRAME_SIZE; ++n) {
        assert(!decode(f, n, &s));
        f[n] ^= 1;
        assert(!decode(f, FRAME_SIZE, &s));
        f[n] ^= 1;
    }
    puts("OSD hors ligne : valeurs, signes, contrôle des longueurs et intégrité OK");
    return 0;
}
