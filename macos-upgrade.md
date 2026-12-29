# MacBook Air (Early 2015) macOS Upgrade & Flutter Compatibility Guide

## Hardware & Current System Summary
- **Model:** `MacBookAir7,2` (MacBook Air 13-inch, Early 2015)
- **GPU:** Intel HD Graphics 6000 (Broadwell architecture — Legacy Metal)
- **Memory:** 8 GB RAM
- **Current OS:** macOS 12.7.6 Monterey (`21H1320`)
- **Storage:** 113 GiB SSD (~20 GiB currently available)

---

## OCLP Issue #1008 Compatibility Matrix

According to [Dortania OCLP Issue #1008](https://github.com/dortania/OpenCore-Legacy-Patcher/issues/1008) (*Legacy Metal Graphics Support and macOS Ventura – Sequoia*), Intel Broadwell (HD Graphics 6000) is fully supported by OpenCore Legacy Patcher's Legacy Metal root patches on both **macOS 14 Sonoma** and **macOS 15 Sequoia** via mature **OCLP 2.x** builds.

| Target OS | OCLP Status on `MacBookAir7,2` | Xcode / Flutter Fit | Recommendation |
| :--- | :--- | :--- | :--- |
| **macOS 15 Sequoia** | Stable (OCLP 2.x) | Runs **Xcode 16.x** and **Xcode 26.x**; best longevity for latest Flutter + Apple SDK requirements | **Best choice** |
| **macOS 14 Sonoma** | Stable (OCLP 2.x) | Meets the macOS 14 minimum; caps out at **Xcode 16.x** (requires 14.5+) | Good fallback if you want slightly lighter OS overhead |
| **macOS 26 Tahoe** | Pre-release / RC (OCLP 3.0.0) | Heavier UI ("Liquid Glass"), drops native `AppleHDA` audio, ongoing quirks | **Skip for now** |

**Summary:** Upgrade to **macOS 15 Sequoia** (or **macOS 14.5+ Sonoma** if you specifically want the lightest OS that clears the macOS 14 minimum). Both use the same Broadwell root-patch stack in OCLP 2.x, and 8 GB RAM is sufficient for either.

---

## Flutter & Xcode Caveats (Legacy Metal / Issue #1008)

Because Intel HD Graphics 6000 is a **Legacy Metal** GPU (patched using Monterey-era drivers, **no Metal 3**):

1. **iOS Simulator Limitations:** Modern Xcode / iOS Simulator runtimes rely heavily on newer Metal features that patched Broadwell drivers do not implement, often resulting in a black screen or crashes. Compiling, signing, and hot-reloading Flutter apps works, so plan to test on a **physical iPhone/Android device**, **Flutter Web**, or **macOS desktop** rather than relying on the iOS Simulator.
2. **Disable Automatic macOS Updates:** Every Apple point update overwrites the system volume snapshot and strips OCLP's graphics and Wi-Fi patches (causing a sluggish UI until you re-open OCLP and run **Post-Install Root Patch**).
3. **Minor Issue #1008 Quirks:** Safari DRM playback (e.g., Netflix, Prime Video) will fail on non-native GPUs (use Chrome or Firefox instead), and some Metal-intensive macOS apps (Maps, dynamic wallpapers, certain Photos edits) may glitch.

---

## Storage Bottleneck (Action Required Before Upgrading)

Your internal SSD is **113 GiB** with only **20 GiB currently free**:
- **macOS 14/15 upgrade:** Requires **~35–40 GB free** for the installer and system snapshot.
- **Flutter toolchain:** **Xcode + iOS/macOS SDKs + Flutter + CocoaPods** requires another **~40–50 GB**.

You will not be able to fit macOS 14/15 + Xcode + Flutter on 20 GiB of free space. Consider freeing up substantial disk space or upgrading the replaceable internal SSD to a **512 GB or 1 TB NVMe SSD + Sintech adapter** before proceeding.

---

## Upgrade Checklist

1. **Back up macOS 12.7.6** using Time Machine (or a full disk backup) so you can roll back cleanly if needed.
2. **Resolve disk space** (free up at least 40 GB for the OS upgrade alone, or 80+ GB total for Xcode + Flutter; ideally upgrade the SSD).
3. **Download OpenCore Legacy Patcher (OCLP 2.x)** from the official Dortania GitHub releases.
4. **Build a bootable USB installer** for **macOS 15 Sequoia** (recommended) or **macOS 14.5+ Sonoma** using OCLP, and install OpenCore to the USB EFI.
5. **Install macOS** by booting from the USB EFI (`Option` key at startup).
6. **Install OpenCore to the internal SSD** when prompted after boot so you can boot without the USB drive.
7. **Run Post-Install Root Patch** inside the OCLP app immediately after first boot to restore Intel HD 6000 graphics acceleration and Wi-Fi.
8. **Disable automatic macOS updates** in System Settings → Software Update, and remember to re-run **Post-Install Root Patch** after any manual point update.
9. **Install Flutter & Xcode** (and set up physical device / Flutter Web / macOS desktop testing).
