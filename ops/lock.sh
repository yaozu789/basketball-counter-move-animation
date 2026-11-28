# Shared crash-safe lock on .coordinator, sourced by ops/claim.sh and ops/resume-watch.sh.
# lock_acquire <dir>: 0 when held, 1 after LOCK_WAIT seconds (default 30).
# A lock whose owner process is gone, or that has no owner after a minute, is reclaimed.
lock_acquire() {
  lock_dir=$1
  tries=0
  until mkdir "$lock_dir" 2>/dev/null; do
    tries=$((tries + 1))
    [ "$tries" -gt "${LOCK_WAIT:-30}" ] && return 1
    owner=$(cat "$lock_dir/pid" 2>/dev/null)
    if [ -n "$owner" ] && ! kill -0 "$owner" 2>/dev/null; then
      rm -rf "$lock_dir"
      continue
    fi
    if [ -z "$owner" ] && [ -n "$(find "$lock_dir" -maxdepth 0 -mmin +1 2>/dev/null)" ]; then
      rm -rf "$lock_dir"
      continue
    fi
    sleep 1
  done
  echo $$ > "$lock_dir/pid"
}
lock_release() { rm -rf "$1"; }
