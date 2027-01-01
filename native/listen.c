// Passive reception only. No configuration change, kernel driver detachment,
// reset, vendor command, OUT transfer or raw recording.
#include <libusb.h>
#include <stdio.h>
#include <signal.h>
#include <time.h>
#include <string.h>
#include "telemetry.h"
#include "profile.h"

static volatile sig_atomic_t stopped = 0;
static void quit(int sig) {
    (void)sig;
    stopped = 1;
}

static double seconds(void) {
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    return now.tv_sec + now.tv_nsec / 1e9;
}

static uint8_t input_endpoint(const struct libusb_config_descriptor *config) {
    uint8_t input = 0;
    for (int i = 0; i < config->bNumInterfaces; ++i) {
        const struct libusb_interface *f = &config->interface[i];
        if (f->num_altsetting != 1) continue;
        const struct libusb_interface_descriptor *d = f->altsetting;
        if (d->bInterfaceNumber != 4 || d->bInterfaceClass != LIBUSB_CLASS_VENDOR_SPEC ||
            d->bInterfaceSubClass != 0x43 || d->bInterfaceProtocol != 1 || d->bAlternateSetting != 0) continue;
        for (int j = 0; j < d->bNumEndpoints; ++j) {
            const struct libusb_endpoint_descriptor *ep = &d->endpoint[j];
            if ((ep->bEndpointAddress & LIBUSB_ENDPOINT_DIR_MASK) != LIBUSB_ENDPOINT_IN ||
                (ep->bmAttributes & LIBUSB_TRANSFER_TYPE_MASK) != LIBUSB_TRANSFER_TYPE_BULK) continue;
            if (input) return 0;
            input = ep->bEndpointAddress;
        }
    }
    return input;
}

static int listen_only(libusb_device_handle *handle, uint8_t input) {
    if (!(input & LIBUSB_ENDPOINT_IN)) return 1;
    unsigned char buffer[16384 + FRAME_SIZE];
    size_t kept = 0;
    double start = seconds(), last = start;
    while (!stopped && seconds() - start < 120) {
        int len = 0;
        int rc = libusb_bulk_transfer(handle, input, buffer + kept, 16384, &len, 180);
        if ((rc < 0 && rc != LIBUSB_ERROR_TIMEOUT) || len < 0 || len > 16384) return 4;
        size_t used = kept + (size_t)len;
        size_t i = 0;
        while (i + FRAME_SIZE <= used) {
            Sample s;
            if (!decode(buffer + i, FRAME_SIZE, &s)) { ++i; continue; }
            printf("{\"height\":%.1f,\"north\":%.1f,\"east\":%.1f,\"down\":%.1f,"
                   "\"pitch\":%.1f,\"roll\":%.1f,\"yaw\":%.1f}\n",
                   s.height/10., s.north/10., s.east/10., s.down/10.,
                   s.pitch/10., s.roll/10., s.yaw/10.);
            if (fflush(stdout) != 0) return 4;
            i += FRAME_SIZE;
            last = seconds();
        }
        kept = used - i;
        memmove(buffer, buffer + i, kept);
        if (seconds() - last > 4) return 5;
    }
    return 0;
}

int main(void) {
    signal(SIGTERM, quit);
    signal(SIGINT, quit);
    signal(SIGPIPE, SIG_IGN);
    libusb_context *ctx = NULL;
    libusb_device **devices = NULL;
    libusb_device_handle *handle = NULL;
    int headset = 0;
    struct libusb_config_descriptor *config = NULL;
    int result = 1;
    if (libusb_init(&ctx)) return 1;
    ssize_t count = libusb_get_device_list(ctx, &devices);
    if (count < 0) goto done;
    for (ssize_t i = 0; i < count; ++i) {
        struct libusb_device_descriptor d;
        if (libusb_get_device_descriptor(devices[i], &d) == 0 &&
            d.idVendor == 0x2ca3 && d.idProduct == 0x0020) {
            // The observed Goggles 3 uses the same VID, PID and interface as the aircraft.
            // Recheck the standard product descriptor on the very handle used for reception.
            libusb_device_handle *candidate = NULL;
            unsigned char name[256] = {0};
            if (!d.iProduct || libusb_open(devices[i], &candidate) < 0) goto done;
            int n = libusb_get_string_descriptor_ascii(candidate, d.iProduct, name, sizeof(name) - 1);
            enum usb_profile profile = n > 0 ? product_profile((const char *)name) : UNKNOWN_PROFILE;
            if (profile == AIRCRAFT && !handle) {
                handle = candidate;
                continue;
            }
            libusb_close(candidate);
            if (profile == UNKNOWN_PROFILE) { result = 7; goto done; }
            if (profile == AIRCRAFT || headset) { result = 8; goto done; }
            headset = 1;
        }
    }
    if (!handle) { result = headset ? 6 : 2; goto done; }
    if (libusb_get_active_config_descriptor(libusb_get_device(handle), &config) < 0) goto done;
    uint8_t input = input_endpoint(config);
    if (!input) goto done;
    if (libusb_claim_interface(handle, 4) < 0) { result = 3; goto done; }
    result = listen_only(handle, input);
    libusb_release_interface(handle, 4);
done:
    if (handle) libusb_close(handle);
    if (config) libusb_free_config_descriptor(config);
    if (devices) libusb_free_device_list(devices, 1);
    libusb_exit(ctx);
    return result;
}
