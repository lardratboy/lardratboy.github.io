"""Floating provinces for V. Blender Z up, south faces the player.
All parts share the origin except the independently articulated residents."""
hues=['ff5829','ffc644','95e74a','cd81ff','42e9ff','ff84ae','ff822c','9cdeff','69eeac']
roofs=['ae271c','117c79','dd402d','5e3897','1469b5','b02866','9c3826','449bda','448d38']
earth=['563135','987042','5f8a48','4b4168','33aaba','5b355c','654140','9ad5ef','477447']
snow='ddfaff'; coal='#312941'; bark='754435'; pearl='+f4d9ad'
def xy(t,r,z):return (r*cos(t),r*sin(t),z)
def post(x,y,z,h,r,c,top=None,n=8):rod((x,y,z),(x,y,z+h),r,c,top,n)
def rock(x,y,z,h,r,c):
    lathe((x,y,z),[(0,r),(.68*h,.77*r),(h,.07*r)],c,6,rot=(rnd(-.18,.18),rnd(-.17,.17),0))
def cap(x,y,z,r,c):
    lathe((x,y,z),[(0,r),(.1*r,r*1.05),(.28*r,.81*r),(.72*r,.38*r),(1.4*r,.04*r)],c,9)
    ring((x,y,z+.08*r),r,.045*r,gold,n=10)
    ball((x,y,z+1.4*r),r*.108,edge,6,4)
def tower(x,y,h,r,c,base=0):
    post(x,y,base,h,r,'#a79094' if k!=3 else '#61527b',.91*r,10)
    for z in [.1,h*.64,h-.04]:
        post(x,y,base+z-.05,.1,1.09*r,brass,n=10)
    for j in range(7):
        a=tau*j/7
        box((x+.95*r*cos(a),y+.95*r*sin(a),base+.79*h),(.08,.27*r,.21*h),shine,.015,(0,0,a))
    cap(x,y,base+h,r*1.34,c)
def shroom(x,y,z,r):
    post(x,y,z,1.4*r,.32*r,bone,.22*r)
    lathe((x,y,z),[(.95*r,.36*r),(r,r),(1.3*r,.91*r),(1.75*r,.45*r),(1.85*r,.02*r)],pick(['df3842','ed7825','d33a62']),9)
    for j in range(5):
        a=tau*j/5
        ball((x+.72*r*sin(a),y+.72*r*cos(a),z+1.5*r),r*.13,bone,5,3)
def tree(x,y,h):
    post(x,y,0,h,.15*h,bark,.055*h)
    for j in range(3):
        a=tau*j/3
        ball((x+h*.18*cos(a),y+h*.18*sin(a),h*(.84+.12*j)),(.37*h,.33*h,.36*h),['306643','488b38','a3ce44'][j],7,4)
def cog(x,y,z,r):
    ring((x,y,z),r,r*.16,gold,True,16)
    for j in range(10):
        a=j*tau/10
        box((x+r*sin(a),y,z+r*cos(a)),(.22*r,.29*r,.6*r),brass,.018,(0,a,0))
        if j%2:rod((x,y,z),(x+r*sin(a),y,z+r*cos(a)),.07*r,edge)
    ball((x,y-.08,z),.21*r,shine)
part('Isle')
lathe((0,0,0),[(-2.29,.18),(-1.79,1.46),(-.94,2.75),(-.34,3.44),(-.13,3.51)],coal,18)
for j in range(18):
    a=tau*j/18
    x,y,z=xy(a,2.86,-.23)
    lathe((x,y,z),[(-rnd(.86,1.93),.033),(-.5,.5),(-.04,.63)],pick(slates),6,rot=(.39*sin(a),-.39*cos(a),a))
for z,r in [(-.24,3.47),(-.44,3.36),(-1.73,1.58)]:ring((0,0,z),r,.047,gold,n=36)
gem((0,0,-2.16),.46,mint)
for j in range(9):
    a=tau*j/9
    gem(xy(a,3.46,-.33),.154,edge)
part('Shrine')
lathe((0,0,0),[(0,.69),(.14,.69),(.21,.49),(.57,.34),(.65,.51),(.78,.52)],coal,8)
for z,r in [(.14,.66),(.31,.45),(.66,.53),(.8,.5)]:ring((0,0,z),r,.049,edge,n=8)
for j in range(6):gem(xy(j*tau/6,.453,.46),.145,mint)
part('Memorial')
for z,r in [(0,.81),(.13,.7),(.25,.62)]:post(0,0,z,.13,r,brass if z==.13 else dark,n=10)
for s in D:
    post(s*.51,0,.35,.74,.135,brass)
    gem((s*.51,0,1.15),.215,light)
ring((0,0,1.18),.64,.115,gold,True)
ring((0,0,1.18),.53,.031,edge,True)
for j in range(9):
    a=tau*j/9
    gem((.64*sin(a),-.097,1.18+.64*cos(a)),.106,light)
for x in [-.24,0,.24]:
    post(x,0,1.75,.46 if not x else .31,.12,gold,.007)
part('SealStar')
gem((0,0,0),.41,light)
for j in range(8):
    a=tau*j/8
    rod((0,0,0),(.48*sin(a),0,.48*cos(a)),.11,edge,.003)
for k in range(9):
    shine='!'+hues[k]; dye=roofs[k]
    part('Land'+str(k))
    post(0,0,-.15,.15,3.5,earth[k],n=36)
    for j in range(17):
        x,y,z=xy(tau*j/17,2.87,.02)
        post(x,y,z,.047,.29,pick(stones) if k not in (4,7) else '*91efff',n=6)
    for j in range(5):
        x,y,z=xy(j*.51+.48,2.71,0)
        h=rnd(.56,1.62)
        if k==0:
            rock(x,y,z,h,.59,coal)
            curve([(x-.16,y-.18,h*.8),(x+.1,y-.51,.35),(x-.29,y-.67,.04)],.063,shine)
        if k==1:
            for i in range(6):post(x+rnd(-.3,.3),y+rnd(-.3,.3),.05,rnd(.19,.77),.21,pick([gold,edge,brass]),n=10)
            gem((x,y,.88),.26,'*f5595f')
        if k==2:shroom(x,y,z,h*.54)
        if k==3:
            box((x,y,.41),(.47,.28,.8),coal,.061)
            ball((x,y,.78),(.235,.14,.24),coal)
            gem((x,y-.145,.68),.119,shine)
        if k==4:
            rock(x,y,z,h,.63,'#437b90')
            for i in range(3):post(x+.16*i,y-.45,.02,h*.69,.112,'*40ddef')
        if k==5:
            post(x,y,z,1.52,.12,bark)
            ball((x,y,1.22),(.32,.33,.57),'fbd6d5',8,5)
            for i in range(3):ring((x,y,1.1+.13*i),.326,.021,shine,n=10)
        if k==6:
            post(x,y,0,h,.28,dark)
            for z in [.17,h-.09]:post(x,y,z,.12,.33,brass)
            post(x,y,h,.05,.22,fire)
        if k==7:
            for i in range(3):rock(x+rnd(-.28,.28),y,0,h*(1+.35*i),.29,pick(['*5ebffa','*ccefff','*8496f9']))
        if k==8:tree(x,y,h)
    for s in D:
        for i in range(4):
            x=s*(2.72+.36*sin(i*2));y=-.42*i+.31
            ball((x,y,.15),(.34,.35,.32),earth[k],7,4)
            gem((x,y,.42),.18,shine)
    if k==4:
        for i in range(5):
            x=-.49+.245*i
            curve([(x,-2.5,.075),(x,-3.51,.04),(x,-3.67,-.35),(x,-3.72,-1.32-.15*(i%3))],[.154,.16,.13,.025],pick(['*53ceff','!76e8ff']))
    if k==5:
        for j in range(4):
            rope=[xy(.48+.51*(j+t),2.703,1.53-.17*sin(t*pi)) for t in (0,.33,.66,1)]
            curve(rope,.038,pearl)
    part('Town'+str(k))
    if k==0:
        lathe((0,.73,0),[(0,1.65),(.65,1.13),(1.9,.69),(2.04,.82)],coal,9)
        post(0,.73,2.04,.05,.786,shine)
        for i in range(6):
            a=i*tau/6
            curve([(r*cos(a+.11*j),.73+r*sin(a+.11*j),z) for j,(r,z) in enumerate([(.61,2.11),(.86,2),(.8,1.44),(1.29,.51),(1.74,.04)])],.082,shine)
        for s in D:
            ball((s*1.27,-.54,.49),(.36,.38,.54),'*e03014')
            ring((s*1.27,-.54,.45),.376,.06,gold)
    if k in (1,3):
        tower(0,1,2.61,.81,dye)
        for s in D:tower(s*1.19,.43,1.71,.51,dye)
        box((0,.28,.65),(2.1,.62,1.27),brass if k==1 else coal)
        for i in range(3):box(((i-1)*.27,-.043,.46),(.2,.12,.83),shine)
        if k==1:
            for i in range(9):ball((rnd(-1,1),rnd(-.92,-.35),.11),(.22,.23,.13),edge,7,3)
        else:
            for i in range(3):post((i-1)*.64,-.52,.07,.57,.062,shine)
    if k==2:
        for x,y,r in [(0,1,1.16),(-1.29,-.09,.72),(1.12,-.17,.77)]:
            shroom(x,y,0,r*1.14)
            post(x,y,0,1.3*r,.57*r,'efbf86')
            box((x,y-.54*r,.38*r),(.41*r,.12,.76*r),bark)
            for s in D:ball((x+s*.41*r,y-.41*r,.75*r),(.121,.081,.14),light)
            post(x+.52*r,y,1.32*r,.87*r,.158*r,brass)
    if k==4:
        for s in D:
            post(s*1.13,.6,0,1.7,.27,pearl)
            cap(s*1.13,.6,1.67,.5,dye)
        for j in range(11):
            a=(j-5)*pi/11
            box((1.1*sin(a),.6,1.55+1.1*cos(a)),(.31,.51,.42),edge if j%2 else snow,.02,(0,a,0))
        ring((0,.61,1.36),.77,.072,shine,True)
        for i in range(5):gem((0,.6,1.8-i*.24),.131,mint)
    if k==5:
        for s in D:
            tower(s*1.41,.72,2.17,.36,dye)
            shroom(s*1.62,-.19,0,.41)
        for i in range(8):
            a=i*tau/8
            rod((0,.54,1.41),(1.41*sin(a),.54,1.41+1.41*cos(a)),.034,pearl)
        for r in [.38,.75,1.14,1.4]:ring((0,.54,1.41),r,.033,pearl,True,8)
        gem((0,.41,1.41),.413,shine)
    if k==6:
        for i in range(3):
            x=(i-1)*.97
            box((x,1,1),(.95,1.26,2),dark)
            cap(x,1,1.97,.76,dye)
            for j in range(2):box((x+(j-.5)*.33,.33,1.28),(.13,.16,.6),fire)
        cog(-.59,.03,.89,.76);cog(.68,.04,.6,.5)
    if k==7:
        for x,y,h in [(-1,.65,1.9),(0,1.14,3.41),(1.09,.79,2.34),(-.42,-.11,1.28),(.45,.15,1.63)]:
            lathe((x,y,0),[(0,.5),(h*.7,.47),(h,.02)],'*5acaf5',6)
            ring((x,y,h*.59),.46,.051,pearl,n=6)
            gem((x,y,h+.15),.115,light)
    if k==8:
        tree(0,.82,2.53)
        for s in D:
            curve([(0,.82,1.71),(s*.98,.49,2.37),(s*1.48,.04,1.84)],[.25,.13,.045],bark)
            tower(s*1.38,.09,1,.45,dye)
            gem((s*1.48,.04,1.61),.23,light)
            for i in range(3):curve([(0,.79,.99),(s*.49,.29+i*.33,.3),(s*1.16,-.16+i*.44,.04)],[.21,.14,.013],bark)
    # Individual residents. Origin is at the feet, faces look south.
    part('Soul'+str(k))
    skin=['e74e28','257b7c','96b431','*9675db','*58d2ee','4b2749',brass,'*68b7f2','78ba43'][k]
    if k==0:
        curve([(0,.08,.36),(.37,.39,.16),(.76,.58,.17),(.89,.56,.52)],[.2,.15,.07,.015],skin)
        gem((.89,.56,.56),.19,fire)
        for s in D:
            layer([[(s*.11,.1,.5),(s*.84,.12,1.04),(s*.73,.09,.43),(s*.24,.12,.38)],
                   [(s*.11,.16,.5),(s*.84,.18,1.04),(s*.73,.15,.43),(s*.24,.18,.38)]],'b12a43')
            rod((s*.17,.1,.61),(s*.84,.12,1.04),.068,edge,.013)
            rod((s*.22,.02,.89),(s*.46,.06,1.38),.126,bone,.003)
        ball((0,-.48,.62),(.27,.19,.16),'f79641')
    if k in (1,2,3,7):
        lathe((0,0,0),[(.05,.47),(.17,.42),(.63,.23)],skin,10)
        ring((0,0,.13),.43,.04,edge,n=10)
        if k==1:
            box((0,.34,.51),(.74,.42,.82),bark)
            for s in D:box((s*.21,.34,.51),(.07,.47,.88),edge)
            ball((0,0,1.06),(.45,.38,.19),'b42542')
            gem((0,-.36,1.06),.129,edge)
        if k==2:shroom(0,0,.51,.58)
        if k==3:
            ring((0,0,1.07),.33,.066,edge,n=8)
            for j in range(5):
                x,y,z=xy(j*tau/5,.32,1.08);post(x,y,z,.32,.09,edge,.01)
        if k==7:
            for s in D:rock(s*.24,.06,.94,.42,.136,pearl)
            ring((0,0,.49),.36,.077,'bd3854',n=9)
    if k==4:
        ball((0,.29,.52),(.41,.86,.38),skin)
        for s in D:
            ball((s*.41,.28,.54),(.36,.21,.058),edge,7,4,(0,-s*.45,0))
            ball((0,1.1,.55+s*.19),(.067,.31,.16),mint,7,4,(s*.56,0,0))
        gem((0,0,1.21),.15,light)
    if k==5:
        ball((0,.4,.59),(.52,.63,.56),dye)
        for s in D:
            for i in range(4):curve([(s*.23,.11,.56),(s*.68,.26*i-.24,.57),(s*.8,.36*i-.51,.053)],[.082,.07,.015],skin)
            gem((s*.19,-.32,.96),.09,shine)
    if k==6:
        box((0,0,.43),(.71,.54,.55),brass,.081)
        cog(0,-.31,.39,.17)
        post(0,0,.98,.38,.045,iron)
        gem((0,0,1.4),.106,shine)
    if k==8:
        for s in D:
            ball((s*.31,.08,1.06),(.15,.08,.36),'b6e53c',7,4,(0,s*.66,0))
            rod((s*.23,-.03,.81),(s*.49,-.06,.84),.13,skin,.01)
    if k not in (4,5):
        if k!=6:ball((0,0,.43),(.32,.26,.32),skin)
        for s in D:
            ball((s*.195,-.05,.1),(.16,.19,.105),dark,7,4)
            ball((s*.354,-.12,.431),(.112,.127,.159),gold if k==6 else skin,7,4)
    ball((0,-.087,.805),(.425,.358,.356),skin)
    ball((0,-.34,.784),(.312,.139,.208),ink,9,5)
    for s in D:ball((s*.124,-.472,.794),(.052,.031,.091),shine,7,4)
