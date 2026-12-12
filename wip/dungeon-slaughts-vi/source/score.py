"""The well sings downward in fifths and resolves into a bell chord.
Stereo PCM for the Blender film and the optional in-game flight cue."""
import math,random,struct,wave
from array import array
from math import pi,sin,exp,cos,tau
rate=44100
n=round(rate*241/24)
L=array('f',[0])*n;R=array('f',[0])*n
def note(t,hz,strength,pan,life,attack=.008):
 start=round(t*rate)
 for j in range(min(round(life*rate),n-start)):
  u=j/rate;x=u*tau*hz
  env=(1-exp(-u/attack))*exp(-4.3*u/life)*strength
  tone=env*(sin(x)+.34*sin(x*2.005)+.15*sin(x*3.004)+.21*sin(x*4.015)*exp(-5*u))
  L[start+j]+=tone*(1-pan);R[start+j]+=tone*pan
for t,f,p in [(0,587,.5),(.21,880,.21),(.43,1175,.7),(1.22,784,.3),(1.46,987.7,.72),(1.84,587,.4),(2.34,440,.34),(2.61,392,.6)]:
 note(t,f,.19,p,1.82)
for t,h in [(0,146.83),(1.35,110),(2.58,98),(4.1,82.41),(5.5,73.415),(6.3,98),(7.22,146.83)]:
 note(t,h,.21,.5,3.4,.18)
for j,t in enumerate([3.32,4.06,4.75,5.36,5.98]):
 note(t,[880,659,587,440,293.66][j],.26,.23+.54*(j%2),1.8)
for j,h in enumerate([196,293.66,392,493.88,587.33,880,987.77,1174.66]):
 note(6.32+.15*j,h,.159,.5+.28*sin(j*2),3.64,.043)
note(8.21,659.26,.141,.38,1.94);note(8.49,587.33,.19,.59,1.7)
rng=random.Random(8)
for side in [L,R]:
 low=slow=0
 for i in range(n):
  t=i/rate
  low+=.12*(rng.uniform(-1,1)-low);slow+=.006*(low-slow)
  env=exp(-((t-4.78)/1.48)**2)
  side[i]+=(slow*1.13+low*.14)*env+.093*sin(tau*(112*t-5.52*t*t))*env
  if i>.284*rate:side[i]+=.226*side[i-int(.284*rate)]
with wave.open('/tmp/vi-score.wav','wb') as w:
 w.setparams((2,2,rate,n,'NONE','PCM'))
 w.writeframes(b''.join(struct.pack('<hh',*(int(math.tanh(2.85*s)*28600*min(1,(n-i)/23600)) for s in (L[i],R[i]))) for i in range(n)))
