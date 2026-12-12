"""A six-second bell canon. Each tick plays backwards as the drum unwinds."""
from math import pi, sin, exp, tanh
from array import array
import wave,struct
rate=44100
frames=6*rate
L=array('f',[0])*frames
R=array('f',[0])*frames
def toll(at,f,life,amp,pan=.5,reverse=False):
    start=int(at*rate)
    for i in range(min(int(rate*life),frames-start)):
        u=i/rate
        if reverse:u=life-u
        x=2*pi*u*f
        v=amp*(1-exp(-u*540))*exp(-u*4.7/life)*(sin(x)+.38*sin(2.001*x)+.22*sin(3.014*x)+.14*sin(4.18*x))
        L[start+i]+=(1-pan)*v
        R[start+i]+=pan*v
for i in range(8):
    toll(.08+.48*i,1600 if i%2 else 1190,.038,.18,.3 if i%2 else .7)
for at,f in [(0,146.83),(.44,293.66),(.91,440),(1.38,587.33),(1.83,740),(2.26,880),(2.72,587.33)]:
    toll(at,f,2,.24)
for i,f in enumerate([880,740,587.33,440,293.66]):
    toll(3.12+.18*i,f,.69,.2,.3+i*.1,True)
for i,f in enumerate([146.83,293.66,440,587.33,740,880,1174.66]):
    toll(4.63+.063*i,f,1.9,.185,.5+.22*sin(i*2))
for channel in [L,R]:
    for i in range(11248,frames):channel[i]+=.24*channel[i-11248]
with wave.open('/tmp/vi-chimes.wav','wb') as w:
    w.setparams((2,2,rate,frames,'NONE','PCM'))
    w.writeframes(b''.join(struct.pack('<hh',*(int(27000*tanh(v*2.25)*min(1,(frames-i)/17700)) for v in (l,r))) for i,(l,r) in enumerate(zip(L,R))))
