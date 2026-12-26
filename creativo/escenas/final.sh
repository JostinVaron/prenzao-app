cd /home/claude/w/mesa; for t in sand bandeja burger perro combo; do /tmp/v3d/bin/python mesa.py $t 1400 40 2>&1 | grep -E "SEG|Error:|, line"; cp m_$t.png g/m_$t.png; done
