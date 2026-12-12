"""Build VI's nine settlements, shaft and cavern. Run with Blender in background.
All moving parts have their own origin. South is -Y. Distances are in room units."""
from pathlib import Path
base=Path(__file__).resolve().parent
exec((base/'sculpt.py').read_text().split("names=['vault'")[0])
parts={};random.seed(1406)
rock=['#302942','#453756','#433851','#332f50','#262644','#303654']
moss=['186a70','23675b','319273','56b575']
bark='693647';copper='+b86b43';lamp='!ffbd52';honey='!ffec92';aqua='!62ffe7';pink='!fa62ba'
def polar(r,t,z):return (r*cos(t),r*sin(t),z)
def post(x,y,z,h,r,c,t=None,n=8):rod((x,y,z),(x,y,z+h),r,c,t,n)
def shaft(r,z,h,w,c,n=36):
    # An open cylinder rather than a capped disk.
    layer([[polar(rad,i*tau/n,z+e) for i in range(n)] for e,rad in [(0,r),(0,r+w),(h,r+w),(h,r),(0,r)]],c,False)
def facet(x,y,z,r,h,c):
    lathe((x,y,z),[(0,r),(.42*h,r*.81),(h,.03*r)],c,6,rot=(rnd(-.34,.34),rnd(-.34,.34),rnd(0,6)))
def crystal(x,y,z,r,h,c):
    lathe((x,y,z),[(0,r*.69),(.18*h,r),(.77*h,.92*r),(h,.04*r)],c,5,rot=(rnd(-.33,.33),rnd(-.32,.32),x+y))
def cap(x,y,z,r,c,n=10):
    lathe((x,y,z),[(.83*r,.16*r),(1.09*r,r),(1.25*r,.99*r),(1.62*r,.61*r),(1.77*r,.06*r)],c,n)
    post(x,y,z,1.12*r,.23*r,'ede3af',.125*r)
    ring((x,y,z+1.08*r),.96*r,.043*r,'!ffc598',False,n)
    for j in range(5):
        t=j*tau/5
        ball((x+.74*r*cos(t),y+.74*r*sin(t),z+1.49*r),(.11*r,.11*r,.062*r),honey,5,3)
def house(x,y,z,w,h,c):
    post(x,y,z,h,w,'#c6997d',.92*w,10)
    for a in range(9):
        t=a*tau/9
        box((x+w*.94*cos(t),y+w*.94*sin(t),z+h*.61),(.07,.29*w,.31*h),pick([lamp,honey]),.014,(0,0,t))
    for iz in [.1,.9]:post(x,y,z+h*iz,.085,w*1.06,bark,n=10)
    box((x,y-w,z+h*.27),(.61*w,.135,h*.54),bark,.035)
    box((x,y-w-.071,z+h*.34),(.35*w,.05,h*.22),lamp)
    lathe((x,y,z+h),[(0,1.4*w),(.17*w,1.39*w),(.66*w,.71*w),(1.4*w,.26*w),(1.88*w,.03)],c,10)
    for a,b in [(.03,1.39),(.61,.79),(1.22,.38)]:ring((x,y,z+h+a*w),w*b,.048,gold,n=10)
    gem((x,y,z+h+w*1.83),w*.18,honey)
def sprite(x,y,z,c):
    ball((x,y,z+.29),(.23,.19,.28),c,7,4)
    ball((x,y-.14,z+.36),(.164,.089,.131),ink,6,4)
    for j in D:
        ball((x+j*.071,y-.222,z+.38),(.024,.026,.052),honey,5,3)
        rod((x+j*.11,y,z+.44),(x+j*.23,y,z+.73),.079,c,.01,5)
        ball((x+j*.11,y-.06,z+.06),(.083,.13,.07),dark,5,3)
def gear(r,n):
    shaft(r*.79,-.12,.24,r*.24,copper,n*2)
    for a in [.79,.98]:ring((0,0,.13),r*a,.049,edge,n=n*2)
    for j in range(n):
        t=j*tau/n
        box(polar(r*1.083,t,0),(r*.24,pi*r/n,.32),gold,.04,(0,0,t))
        if j%2:gem(polar(r*.89,t,.143),.107,aqua)
part('Foundation')
lathe((0,0,0),[(-3.1,.22),(-2.5,1.29),(-1.52,2.61),(-.54,3.8),(-.13,3.83)],'#292942',16)
for i in range(16):
    t=i*tau/16
    x,y,z=polar(3.03,t,-.18)
    lathe((x,y,z),[(-rnd(1.48,3.6),.06),(-.71,.74),(-.02,.8)],pick(rock),5,rot=(.31*sin(t),-.31*cos(t),t))
    if i%2:crystal(x,y,z-1.5,.29,.66,'*65f2ec')
    gem(polar(3.81,t,-.45),.17,edge)
for z,r,c in [(-.37,3.86,gold),(-.66,3.72,copper),(-1.94,2.13,aqua),(-2.12,2.01,brass)]:ring((0,0,z),r,.051,c,n=40)
part('Bridge')
for i in range(11):
    x=(i-5)*.246;z=-.19+.13*x*x
    box((x,0,z),(.23,1.11,.12),pick(['8d5540','b87247','a36346']),.026)
    if i%5==0:
        for s in D:
            post(x,.49*s,z-.3,.96,.071,brass)
            ball((x,.49*s,z+.68),.097,lamp,6,4)
for s in D:
    for z in [.62,-.09]:
        curve([(i*.246,s*.494,z-.19+.13*(i*.246)**2) for i in range(-5,6)],.042,gold if z>0 else dark,5)
part('Wheel')
gear(1.86,16)
for i in range(8):
    t=i*tau/8
    rod((0,0,0),polar(1.52,t,0),.124,brass,.21,5)
    rod((0,0,.126),polar(1.51,t,.126),.027,edge)
post(0,0,-.21,.46,.48,gold)
gem((0,0,.28),.36,aqua)
part('Bell')
lathe((0,0,0),[(0,.62),(.11,.61),(.27,.42),(.65,.33),(.8,.21),(.86,.05)],gold,12)
ring((0,0,.1),.62,.044,light,n=12)
ball((0,0,-.066),.15,lamp)
part('Beacon')
post(0,0,0,.16,.58,brass,n=10)
post(0,0,.16,.63,.39,dark,.29)
for z,r in [(.2,.36),(.69,.34),(.82,.45)]:ring((0,0,z),r,.06,gold,n=12)
for i in range(6):
    a=tau*i/6
    rod(polar(.32,a,.66),polar(.48,a,1.32),.073,edge,.021)
part('Flame')
gem((0,0,0),.47,honey)
for i in range(6):gem(polar(.345,i*tau/6,.07),.13,aqua)
# Each island is composed around a southern quay, leaving the center of each edge open.
soil=['235968','59517c','4a3747','275043','554064','2c426d','61324e','315566','4b383f']
for k in range(9):
    part('Haven'+str(k))
    post(0,0,-.18,.18,3.84,soil[k],n=32)
    for a in range(26):
        t=a*tau/26
        post(*polar(3.58,t,0),.068,.31,pick(rock if k!=3 else moss),n=6)
    for i in range(9):
        post(.165*sin(i),i*.375-3.35,.018,.068,.38,pick(['#968183','#8d7792','#736489']),n=6)
    for i in range(19):
        t=rnd(-.64,pi+.64);r=rnd(2.5,3.46);x,y,z=polar(r,t,0)
        ball((x,y,.06),(rnd(.24,.66),.43,rnd(.24,.58)),pick(moss if k in [0,3,6,7] else rock),6,3)
        if i%3==0:crystal(x,y,.2,.13,.71,pick([aqua,lamp]))
    if k==0: # Moonlit fungal groves
        for x,y,r in [(-1.8,.95,1.28),(.37,1.52,1.9),(2.1,.47,.94),(-.58,-.26,.76),(1.68,-1.22,.49)]:
            cap(x,y,0,r,pick(['d94bb2','ab4bec','f75ca5']))
            for j in D:post(x+j*.48*r,y,1.04*r,-.31*r,.025,lamp)
        house(-2.1,-.7,0,.58,.96,'922744')
    if k==1: # Hanging bell cloister
        for x,h in [(-1.54,2.4),(0,3.42),(1.54,2.4)]:
            for s in D:
                post(x+s*.68,1,0,h,.165,'#a7949a')
                for z in [.11,h*.81,h-.1]:post(x+s*.68,1,z,.16,.235,gold)
            box((x,1,h),(1.77,.57,.28),brass)
            house(x,1,h,.56,.46,'344e9c')
            if x:
                gem((x,1,h*.59),.55,pink)
                rod((x,1,h),(x,1,h*.61),.04,gold)
        for i in range(4):box((0,.5-i*.38,.397-i*.1),(3.3,.4,.17),'#a48998')
    if k==2: # Foundry
        for x in [-1.86,1.86]:
            post(x,1.39,0,3.23,.53,'#6b4952',.38)
            for h in [.7,2,2.99,3.24]:post(x,1.39,h,.112,.53,copper)
            post(x,1.39,3.35,.058,.39,fire)
            curve([(x,1,1.34),(1.29*x,-.08,1.34),(1.29*x,-.55,.1)],.19,brass)
        post(0,1.75,0,2.1,.53,dark)
        rod((0,1.9,2.08),(0,.6,2.08),.31,gold)
    if k==3: # Tree in bloom
        curve([(-.21,0,0),(.28,.4,1.31),(-.21,.51,2.73),(.51,.35,4.2)],[.78,.53,.41,.082],bark)
        for i in range(10):
            a=i*2.4;x,y,z=polar(rnd(1.28,2.3),a,rnd(2.39,3.9));y+=.41
            curve([(0,.44,1.21),(.54*x,.64*y,z-.66),(x,y,z)],[.31,.16,.09],bark)
            ball((x,y,z),(1.04,.93,.77),pick(moss),8,4)
            rod((x,y,z),(x,y,z-1.29),.02,gold)
            gem((x,y,z-1.29),.172,lamp)
        ball((.3,.35,4.14),(1.54,1.5,.81),'8ac73e',9,4)
        box((0,-.4,.57),(.64,.14,1.18),gold)
    if k==4: # Palace of the first dawn
        for i in range(3):
            post(0,.38,0,.26*(i+1),2.72-i*.36,'#9881a0',n=12)
            ring((0,.38,.26*(i+1)),2.72-i*.36,.045,edge,n=12)
        for x,y,w,h in [(0,1,.95,2.7),(-1.57,.82,.62,2),(1.57,.82,.62,2),(-.99,-.72,.48,1.17),(.99,-.72,.48,1.17)]:
            house(x,y,.76,w,h,'803482')
        box((0,-1.26,1.45),(1.01,.44,1.44),brass)
        box((0,-1.51,1.32),(.65,.06,1.09),honey)
        for j in range(3):box((0,-1.55-j*.34,.71-.22*j),(1.41,.41,.21),gold)
    if k==5:
        for i in range(19):
            x=rnd(-2.36,2.36);y=rnd(-.57,2)
            crystal(x,y,.03,rnd(.32,.69),rnd(1.21,4.52),pick(['*76f8ff','*3a9fdb','*9d78f0','*ee8bcf']))
        for j in range(6):gem(polar(1.29,j*tau/6,.36),.29,mint)
    if k==6:
        for x,y,w,h in [(-1.94,.67,.71,1.24),(0,1.66,1.06,1.97),(1.85,.41,.77,1.45),(-.55,-.32,.59,.88)]:
            house(x,y,0,w,h,pick(['a22951','dc4148','385a83']))
        for j in D:post(j*2.2,-.85,0,2.19,.08,brass)
        curve([(j*.55,-.87,1.73+.03*j*j) for j in range(-4,5)],.026,gold)
        for j in range(-3,4):gem((j*.55,-.87,1.58+.03*j*j),.142,pink if j%2 else lamp)
    if k==7: # Pip's landing
        for j in D:
            for a in range(5):box((j*1.77,.56,a*.43+.23),(.67,.65,.424),pick(stones),.057)
            post(j*1.77,.56,2.12,.24,.57,gold,n=6)
            crystal(j*1.77,.56,2.35,.39,1.14,aqua)
            for i in range(3):cap(j*(2.06+.3*i),-.48+.44*i,0,rnd(.31,.7),'e64c76')
        for j in range(11):
            a=j*pi/10
            box((1.77*cos(a),.56,2.18+1.77*sin(a)),(.68,.61,.56),pick(stones),.059,(0,-a,0))
        ring((0,.56,2.03),1.48,.047,aqua,True,32)
        gem((0,.56,3.81),.51,gold)
    if k==8:
        for j in D:
            x=j*1.66
            house(x,1.39,0,.73,1.12,'bb5134')
            curve([(x,1,1.02),(x,-.17,1.02),(x,-.27,.21)],.15,copper)
        post(0,.61,0,2.1,.84,'#81504a',.64)
        for h in [.21,.55,1.31,1.81,2.1]:ring((0,.61,h),.86-h*.105,.094,gold,n=12)
        lathe((0,.61,2.11),[(0,.66),(.26,1.14),(.39,1.11)],copper)
        for j in range(11):
            x,y,z=polar(rnd(0,.75),j*2.4,2.51)
            facet(x,y,z,.31,rnd(.47,1.6),pick([lamp,fire,'!ff5a32']))
    sprite(-1.26,-1.56,.08,pick(['25867c','b04257','9863bc']))
    for j in range(5):
        x,y,z=polar(2.96,3.74+.47*j,.08)
        if abs(x)>.56:cap(x,y,z,rnd(.18,.41),pick(['de493f','336ccc','cd6094']),7)
# Surface ring and deep mechanical well.
part('Orrery')
gear(4.78,30)
for i in range(12):
    a=tau*i/12
    box(polar(4.2,a,.24),(.53,.53,.083),aqua,.03,(0,0,a+pi/4))
    gem(polar(4.2,a,-.21),.31,honey)
part('GateDeck')
shaft(5.45,-1.17,1.13,2.13,'#564056')
for r in [5.46,6.3,7.53]:ring((0,0,0),r,.086,gold,n=60)
for i in range(36):
    a=tau*i/36
    box(polar(6.44,a,.035),(1.76,.97,.09),pick(rock),.03,(0,0,a))
    if i%4==0:
        for k in range(4):post(*polar(6.63,a,k*.36),.36,.4-.038*k,brass)
        gem(polar(6.63,a,1.61),.429,honey)
part('Shaft')
shaft(6.72,27,40,1.3,'#1b162f')
for i in range(27):
    t=tau*i/27
    for j in range(7):
        x,y,z=polar(6.85,t,27+6*j)
        post(x,y,z,4.15 if j==6 else 6.3,rnd(.7,1.24),pick(rock),rnd(.75,1.25),6)
    if i%3==0:
        post(*polar(5.49,t,27),40,.196,copper)
        post(*polar(5.31,t,27),40,.049,aqua)
    else:
        for j in range(15):
            post(*polar(5.62,t,28+2.6*j),rnd(.33,1.84),.045,pick([lamp,pink,aqua]))
for h in [27,29,37,39,47,49,57,59,66]:
    ring((0,0,h),5.52,.19,brass,n=48)
    ring((0,0,h+.19),5.39,.046,edge,n=48)
part('Grotto')
shaft(42,-7,41,2,'#1a162b',60)
shaft(6.65,27,4,39,'#19162c',48)
for i in range(52):
    a=tau*i/52
    x,y,z=polar(rnd(36,41),a,-7)
    post(x,y,z,36,rnd(2.6,6.2),pick(rock),rnd(3.1,6.2),7)
    for j in range(2):
        x,y,z=polar(rnd(28,36),a,-6)
        facet(x,y,z,rnd(1.3,4.4),rnd(6,19),pick(rock))
        x,y,z=polar(rnd(10,34),a,28)
        facet(x,y,z,rnd(1,4),-rnd(2.1,11.3),pick(rock))
    x,y,z=polar(rnd(23,29),a,-6)
    crystal(x,y,z,rnd(.8,1.8),rnd(1.5,6.5),pick(['*467eae','*9563bc','*1797ac']))
    if i%2:
        part("Chimes")
        x,y,z=polar(rnd(8.7,17),a,rnd(11,25))
        post(x,y,z,28-z,.045,copper)
        gem((x,y,z),rnd(.28,.67),pick([aqua,lamp]))
        part('Grotto')
    if i%3==1:
        x,y,z=polar(29,a,rnd(.3,11))
        ball((x,y,z),(4,4,1.77),pick(rock),9,4)
        cap(x,y,z+1.26,rnd(1,3.54),pick(['953283','356ca3','7d4eb7']))
# Ribbons with a continuous stream texture in the fragment shader.
part('Fall')
for j in range(9):
    x=(j-4)*.29
    curve([(x,-.15,0),(x,-1.7,-.11),(x,-2.48,-.84),(x,-2.66,-2.3),(x,-2.71,-12)],.19,pick(['*23c3e6','*57ecff','*328bc9']),5)
part('Spring')
lathe((0,0,0),[(-5,.83),(-3.2,2.17),(-.64,2.77),(0,2.65)],'#343551',9)
for i in range(10):
    a=i*.37-.15
    x,y,z=polar(1.94,a,0)
    facet(x,y,z,1.09,rnd(.72,2.93),pick(rock))
    crystal(x,y-.65,.1,.41,rnd(.44,1.64),aqua)
post(0,0,0,.04,1.86,'*40cde1',n=18)
part('RoyalHalo')
for r in [1.54,1.76]:ring((0,0,0),r,.046,gold,n=32)
for i in range(9):
    t=i*tau/9
    gem(polar(1.63,t,0),.23,honey)
    rod(polar(1.63,t,0),polar(1.96,t,.67),.15,edge,.016,6)
    gem(polar(1.96,t,.67),.133,mint)
# A flight puppet for Pip. Two independent shoulder hinges keep the tips
# moving in genuine arcs even when the entire dragon banks through a ring.
part('Pip')
skin='e54a27'
curve([(0,.08,.36),(.37,.39,.16),(.76,.58,.17),(.89,.56,.52)],[.2,.15,.07,.015],skin)
gem((.89,.56,.56),.19,fire)
ball((0,0,.43),(.32,.26,.32),skin)
ball((0,-.16,.42),(.225,.132,.244),'ffad48',10,6)
for s in D:
    rod((s*.22,.02,.89),(s*.46,.06,1.38),.126,bone,.003)
    ball((s*.195,-.05,.1),(.16,.19,.105),dark,7,4)
    ball((s*.35,-.12,.43),(.112,.127,.159),skin,7,4)
ball((0,-.087,.805),(.425,.358,.356),skin,14,9)
ball((0,-.34,.784),(.312,.139,.208),ink,12,7)
for s in D:
    ball((s*.124,-.472,.794),(.052,.031,.091),fire,8,5)
    ball((s*.124-.011,-.5,.828),.022,honey,6,4)
ball((0,-.48,.62),(.27,.19,.16),'f79641',12,7)
for s in D:
    ball((s*.099,-.621,.676),.031,'713035',6,3)
    part('WingL' if s==-1 else 'WingR')
    joints=[(s*.86,.06,.52),(s*.9,.13,-.02),(s*.62,.16,-.14),(s*.31,.17,-.19),(0,.03,-.11)]
    for a,b in zip(joints,joints[1:]):
        mid=V(a).lerp(V(b),.5)*.79
        layer([[(0,0,0),a,mid,b],[(0,.046,0),V(a)+V((0,.046,0)),mid+V((0,.046,0)),V(b)+V((0,.046,0))]],'af223e')
    for i,p in enumerate(joints[:4]):rod((0,0,0),p,.061 if i==0 else .028,edge if i==0 else skin,.01)
    rod(joints[0],joints[1],.036,gold,.012)
export('underkingdom')
runpy.run_path(str(base/'pack.py'))['pack'](root/'models')
