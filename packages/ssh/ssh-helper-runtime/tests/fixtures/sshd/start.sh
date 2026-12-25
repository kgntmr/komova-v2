#!/bin/sh
set -eu
ssh-keygen -q -t ed25519 -N '' -f /etc/ssh/ssh_host_ed25519_key
install -d -m 700 -o kmv -g kmv /home/kmv/.ssh
install -m 600 -o kmv -g kmv /fixture-key.pub /home/kmv/.ssh/authorized_keys
install -d -m 700 -o kmv -g kmv /home/kmv/workspace
exec /usr/sbin/sshd -D -e -f /etc/ssh/sshd_config
