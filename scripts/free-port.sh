#!/bin/sh
# Stop project listeners on a TCP port; refuse to touch anything else.
# usage: free-port.sh <port> <command-substring>
port="$1"
pattern="$2"

case "$port" in
  ''|*[!0-9]*) echo "free-port: port must be a number, got '$port'" >&2; exit 2 ;;
esac
[ -z "$pattern" ] && { echo 'free-port: missing command pattern' >&2; exit 2; }

pids=$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null)
[ -z "$pids" ] && exit 0

for pid in $pids; do
  cmd=$(ps -p "$pid" -o command= 2>/dev/null)
  case "$cmd" in
    *"$pattern"*) kill "$pid" 2>/dev/null ;;
    *)
      echo "free-port: port $port is held by a non-project process (pid $pid): $cmd" >&2
      exit 1
      ;;
  esac
done

i=0
while lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; do
  i=$((i + 1))
  [ "$i" -ge 50 ] && { echo "free-port: port $port still busy after 5s" >&2; exit 1; }
  sleep 0.1
done
exit 0
