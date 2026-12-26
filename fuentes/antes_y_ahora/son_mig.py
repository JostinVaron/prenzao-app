# Sonido de "Antes y ahora": mismo instrumento del video para los dueños, con los golpes a tiempo con esta imagen.
s=open('/home/claude/w/duo/son_duo.py').read()
s=s.replace("VOZ='/home/claude/w/voz/D5'; OUT='duo.wav'; TOT=77.0","VOZ='/home/claude/w/voz/M5'; OUT='mig.wav'; TOT=84.6")
i=s.index('# --- plancha y prensa'); f=s.index('# --- música'); m=s.index('# --- lo que se mueve'); v=s.index('# --- voz'); w=s.index("for k,t in TV.items()")
MUS=s[f:m].replace('T0=6.95','T0=8.9').replace("toca(.3,[38],.3); toca(1.5,[57],.24); toca(2.7,[62,65],.26); toca(3.9,[45,57,64],.3)","toca(.3,[38],.3); toca(1.5,[57],.2); toca(2.7,[62,65],.22); toca(3.9,[45,57,64],.24); toca(5.1,[46,58,62],.24)").replace('t>73.0','t>78.0').replace('(33.4<t<40 or 55.9<t<66.3)','(38<t<42.2 or 51<t<53.5)').replace('if t>16','if t>11')
MUS=MUS[:MUS.index('toca(73.4')]+"toca(81.35,[29,41,53,57,60,65],.66,.012); toca(82.2,[69],.36); toca(82.8,[72],.34); toca(83.4,[77],.3); pon(F,81.35,B7[:int(1.4*S)],.7)\n"
EFE='''
def plancha(a,d,v): pon(F,a,chis(d,int(95*d/7))*np.interp(np.arange(int(d*S))/S,[0,.4,d-.6,d],[0,.8,.7,0])[:,None],v)
plancha(0,7.6,.34); plancha(27.0,5.9,.3); plancha(42.5,4.0,.14)
def papel(a,p=0): l=int(.13*S); e=np.exp(-np.arange(l)/(.035*S))*(1+.6*np.sin(np.arange(l)*.021)); pon(F,a,hp(r.normal(size=(l,2)),2200)*e[:,None],.12,p)
def aviso(a,v=.12): suena(a,79,v); suena(a+.09,84,v*.9)
for i in range(4): papel(.5+i*.52,-.2+.15*i)
for i,a in enumerate((1.0,1.7,2.4,3.1,3.7,4.3,4.8)): aviso(a,.07+.01*i)
def paso_(a,b,p0,p1):
    for i,t in enumerate(np.arange(a,b,.3)): cae(t,.13,mx_(p0,p1,(t-a)/(b-a)))
mx_=lambda a,b,k:a+(b-a)*k
soplo(6.75,1.2,300,3000,.36); pon(F,7.97,B[:int(.35*S)],.45)
for a in(9.4,10.1): tic(a,.2,-.4)
for i in range(3): cae(12.05+i*.16,.34,-.5+i*.5)
for j in range(3):
    for i in range(5): tic(13.15+j*.28+i*.09,.07,-.5+j*.5,2100+i*90)
aviso(16.35,.2); soplo(17.2,.65,400,2600,.18,False); prensa(17.95,.5); suena(18.0,77,.18); suena(18.14,84,.2)
soplo(19.75,.6,500,3200,.22,False); suena(20.42,72,.2); suena(20.56,77,.2)
for i in range(9): papel(22.22+i*.05,-.8+i*.2)
soplo(23.2,.7,250,1600,.2,False); cae(24.4,.4); cae(24.45,.3,.4)
for a in(27.0,33.0,38.2,42.4,51.2,59.8,62.75,65.05,67.1,71.2,78.05,81.3): soplo(a-.36,.36,250,2400,.24); pon(F,a,B[:int(.35*S)],.42)
suena(27.75,77,.14); soplo(28.0,.9,500,2800,.12,False); aviso(28.95,.16); cae(29.0,.2,-.3); paso_(30.9,32.8,.2,.9)
for a in(35.55,36.3,37.0): tic(a,.2,-.4)
for i in range(26): tic(34.0+3.6*i/25,.045,-.1+.8*i/25,1900)
suena(37.6,77,.16)
paso_(38.2,40.0,-.8,-.1); cae(39.1,.2,.2); papel(40.6); suena(41.1,72,.16); suena(41.24,77,.18)
paso_(42.6,44.6,.7,.1); soplo(47.0,1.35,300,3000,.34)
tic(49.2,.2,-.5); cae(49.4,.3,.5); soplo(49.75,.6,500,3200,.2,False); suena(50.35,72,.18); suena(50.49,77,.18)
aviso(51.95,.2); tic(53.95,.2,-.3); soplo(55.15,.55,400,2600,.18,False); tic(55.4,.2,.4); tic(56.55,.22,.4); prensa(56.85,.45)
for i in range(4): cae(57.17+i*.28,.3,-.5+i*.25)
cae(60.05,.5); cae(63.35,.36); papel(65.2,.4); cae(65.8,.36,.4); cae(68.05,.4); tic(69.45,.3); suena(69.5,77,.2); suena(69.64,84,.2)
for i in range(4): papel(71.77+i*.27,-.5)
soplo(73.0,.45,300,2600,.2,False); cae(73.92,.34,.4)
for i in range(3): cae(75.55+i*.18,.28,.2+i*.3)
for i in range(16): tic(75.95+i*.055,.05,-.3 if i%2 else .4,1500+i*60)
'''
VOC="TV={'01':.6,'02':2.9,'03':8.9,'04':11.8,'05':15.7,'06':22.3,'07':27.3,'08':34.5,'09':38.8,'10':42.8,'11':46.0,'12':51.5,'13':53.9,'14':60.0,'15':62.9,'16':71.6,'17':78.1}\n"
tail=s[w:]; tail=tail[:tail.rindex('for a,b in((9,16)')]+"for a,b in((9,14),(16,21),(27.5,33),(63,69),(72,76)): print('voz',rm(VO,a,b),'resto',rm((M*.24+F*.36)*bajo[:len(M),None],a,b))\n"
exec(s[:i]+MUS+EFE+VOC+tail)
