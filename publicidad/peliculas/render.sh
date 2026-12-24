export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
P=${1:-marca.html}; O=${2:-marca}; D=${3}; N=${4:-4}
rm -f p_$O*.mp4
python3 - "$D" "$N" > /tmp/cortes_$O <<'X'
import sys
d=float(sys.argv[1]);n=int(sys.argv[2]);f=round(d*30);c=[round(f*i/n) for i in range(n+1)]
for i in range(n): print(i,c[i]/30,c[i+1]/30)
X
while read i a b; do python3 filmar.py $P p_${O}_$i.mp4 $a $b & done < /tmp/cortes_$O; wait
for i in $(seq 0 $((N-1))); do echo "file '$PWD/p_${O}_$i.mp4'"; done > /tmp/l_$O.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i /tmp/l_$O.txt -i $O.wav -map 0:v -map 1:a -c:v copy -af "loudnorm=I=${5:--16}:TP=-1.5:LRA=11" -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart $O.mp4 && echo LISTO $O
