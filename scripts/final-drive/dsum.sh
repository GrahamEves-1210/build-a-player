# dprobe's live headline in one line: comp/att incl. throwaways (comp / comp+inc+int), excl. them, sacks, scrambles,
# pressure, throwaways.   bash scripts/final-drive/dsum.sh <dprobe output file>
awk '/^LIVE/{L=1} L&&/kinds:/{match($0,/comp [0-9]+/);c=substr($0,RSTART+5,RLENGTH-5);match($0,/inc [0-9]+/);i=substr($0,RSTART+4,RLENGTH-4);match($0,/int [0-9]+ \(/);n=substr($0,RSTART+4,RLENGTH-6)} L&&/dropbacks/{match($0,/away [0-9]+/);a=substr($0,RSTART+5,RLENGTH-5);print "comp incl away " sprintf("%.1f",100*c/(c+i+n)) " · excl " sprintf("%.1f",100*c/(c+i+n-a)) " · " $0; exit}' "$1"
