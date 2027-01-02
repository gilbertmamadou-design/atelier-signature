#!/bin/bash
# Nova OS — fabrique une nouvelle version à partir de l'image précédente (Nova OS 1.1 : système de base + installateur).
#   sudo bash construire.sh <image-de-base.iso> <image-de-sortie.iso> [version] [suite-mag-linux.tar.gz]
# Étapes : extraire le système de l'image de base -> y ajouter nova-os/fichiers/ -> lancer dans-le-systeme.sh dedans
#          -> recompresser -> image hybride BIOS + UEFI signée (Secure Boot : shim Microsoft -> grub et noyau Canonical).
set -euo pipefail
BASE=$(readlink -f "$1"); SORTIE=$(readlink -f "$2"); V="${3:-1.2}"; SUITE="${4:-}"
ICI=$(cd "$(dirname "$0")" && pwd)
T="${NOVA_TRAVAIL:-/mnt/nova-travail}"
R="$T/systeme"; I="$T/image"; B="$T/base"
rm -rf "$T"; mkdir -p "$R" "$I" "$B"

demonter() { for d in run sys proc dev/pts dev; do umount -l "$R/$d" 2>/dev/null || true; done; umount -l "$B" 2>/dev/null || true; }
trap demonter EXIT

echo "== 1. Système de l'image de base"
mount -o loop,ro "$BASE" "$B"
unsquashfs -f -d "$R" "$B/casper/filesystem.squashfs" >/dev/null
umount "$B"

echo "== 2. Fichiers Nova $V"
cp -a "$ICI/fichiers/." "$R/"
cp "$ICI/dans-le-systeme.sh" "$R/tmp/dans-le-systeme.sh"
[ -n "$SUITE" ] && cp "$SUITE" "$R/tmp/suite-mag-linux.tar.gz"

echo "== 3. Dans le système"
for d in dev dev/pts proc sys run; do mount --bind /$d "$R/$d"; done
mv "$R/etc/resolv.conf" "$R/etc/resolv.conf.nova" 2>/dev/null || true
cp /etc/resolv.conf "$R/etc/resolv.conf"
chroot "$R" /usr/bin/env NOVA_VERSION="$V" /bin/bash /tmp/dans-le-systeme.sh
rm -f "$R/etc/resolv.conf"; mv "$R/etc/resolv.conf.nova" "$R/etc/resolv.conf" 2>/dev/null || ln -s ../run/systemd/resolve/stub-resolv.conf "$R/etc/resolv.conf"
for d in run sys proc dev/pts dev; do umount -l "$R/$d"; done
rm -f "$R/root/.bash_history"; rm -rf "$R/var/log/"*.log "$R/var/cache/apt/archives/"*.deb

echo "== 4. Image"
mkdir -p "$I/casper" "$I/boot/grub/i386-pc" "$I/boot/grub/fonts" "$I/EFI/boot" "$I/.disk"
cp "$(ls -1 $R/boot/vmlinuz-* | sort -V | tail -1)" "$I/casper/vmlinuz"
cp "$(ls -1 $R/boot/initrd.img-* | sort -V | tail -1)" "$I/casper/initrd"
cp "$R/boot/memtest86+x64.efi" "$I/boot/memtest86+x64.efi" 2>/dev/null || true
cp "$R/boot/memtest86+x64.bin" "$I/boot/memtest86+x64.bin" 2>/dev/null || true
chroot "$R" dpkg-query -W --showformat='${Package} ${Version}\n' > "$I/casper/filesystem.manifest"
mksquashfs "$R" "$I/casper/filesystem.squashfs" -comp xz -Xbcj x86 -b 1M -noappend -wildcards -e 'var/log/*' -e 'tmp/*' >/dev/null
du -sx --block-size=1 "$R" | cut -f1 > "$I/casper/filesystem.size"
touch "$I/nova-os"
echo "Nova OS $V \"Nova\" - Release amd64 ($(date +%Y%m%d))" > "$I/.disk/info"
cp "$ICI/iso/fond.png" "$I/boot/grub/fond.png"
mkdir -p "$I/boot/grub/theme" && cp "$ICI/iso/theme/"* "$I/boot/grub/theme/"
cp /usr/share/grub/unicode.pf2 "$I/boot/grub/fonts/" 2>/dev/null || true
sed "s/@VERSION@/$V/g" "$ICI/iso/grub.cfg" > "$I/boot/grub/grub.cfg"

# UEFI signé : shim (signé Microsoft) -> grub signé Canonical -> noyau signé
cp "$R/usr/lib/shim/shimx64.efi.signed.latest" "$I/EFI/boot/bootx64.efi" 2>/dev/null || cp "$R/usr/lib/shim/shimx64.efi.signed" "$I/EFI/boot/bootx64.efi"
cp "$R/usr/lib/shim/mmx64.efi" "$I/EFI/boot/mmx64.efi"
cp "$R/usr/lib/grub/x86_64-efi-signed/gcdx64.efi.signed" "$I/EFI/boot/grubx64.efi"
rm -f "$T/efi.img"; mkfs.msdos -C "$T/efi.img" 10240 >/dev/null
mmd -i "$T/efi.img" ::/EFI ::/EFI/boot
mcopy -i "$T/efi.img" "$I/EFI/boot/bootx64.efi" "$I/EFI/boot/mmx64.efi" "$I/EFI/boot/grubx64.efi" ::/EFI/boot/

# BIOS
grub-mkimage -O i386-pc-eltorito -o "$I/boot/grub/i386-pc/eltorito.img" -p /boot/grub \
  biosdisk iso9660 part_gpt part_msdos fat ext2 normal configfile search search_fs_file linux linux16 \
  all_video gfxterm gfxmenu png font echo test ls cat boot
cp /usr/lib/grub/i386-pc/*.mod /usr/lib/grub/i386-pc/*.lst "$I/boot/grub/i386-pc/"

rm -f "$SORTIE"
xorriso -as mkisofs -r -V "NOVA_OS" -o "$SORTIE" -J -joliet-long -l \
  --grub2-mbr /usr/lib/grub/i386-pc/boot_hybrid.img \
  -partition_offset 16 --mbr-force-bootable \
  -append_partition 2 28732ac11ff8d211ba4b00a0c93ec93b "$T/efi.img" \
  -appended_part_as_gpt \
  -iso_mbr_part_type a2a0d0ebe5b9334487c068b6b72699c7 \
  -c /boot.catalog \
  -b /boot/grub/i386-pc/eltorito.img -no-emul-boot -boot-load-size 4 -boot-info-table --grub2-boot-info \
  -eltorito-alt-boot -e '--interval:appended_partition_2:::' -no-emul-boot \
  "$I" 2>&1 | tail -3
ls -la "$SORTIE"
sha256sum "$SORTIE"
echo "NOVA_IMAGE_OK"
