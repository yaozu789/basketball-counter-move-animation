# OS-held lock shared by ops/claim.sh and ops/resume-watch.sh.
# lock_run <file>: acquire an exclusive lock, then exec the remaining command.
# The command owns the lock descriptor; the OS releases it when that process exits.
lock_run() {
  lock_file=$1
  shift
  perl -MFcntl=:flock,:DEFAULT -e '
    use Time::HiRes qw(sleep);
    my ($path, @command) = @ARGV;
    open my $lock, ">>", $path or die "open $path: $!\n";
    my $deadline = time + ($ENV{LOCK_WAIT} // 30);
    while (!flock($lock, LOCK_EX | LOCK_NB)) {
      exit 75 if time >= $deadline;
      sleep 0.1;
    }
    my $fd_flags = fcntl($lock, F_GETFD, 0);
    defined($fd_flags) && fcntl($lock, F_SETFD, $fd_flags & ~FD_CLOEXEC)
      or die "keep lock descriptor open: $!\n";
    exec @command or die "exec $command[0]: $!\n";
  ' "$lock_file" "$@"
}
