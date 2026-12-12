"""Nine small sculptures. Run through sculpt.py for geometry and AO baking."""
ruby='*f93418'; sky='*42d8ff'; jade='*48f7b0'; violet='*ad66fa'
ivory='+fff0ba';black='+34203d';sun='!ffdb5c';silver='+b3cfee'
def radial(a,r,z):return (r*sin(a),-r*cos(a),z)
def loops(z,r,w,c=gold):ring((0,0,z),r,w,c,False,32)
def pin(p,r,c):
    ball(p,(r,r*.59,r),gold)
    ball((p[0],p[1]-.42*r,p[2]),(.78*r,.4*r,.78*r),c,8,4)
def arc(z,r,n):
    return [radial(t*tau/n,r,z) for t in range(n)]
def settings(n,r,z,c):
    for a in range(n):
        ball(radial(a*tau/n,r,z),.07,gold)
        ball(radial(a*tau/n,r+.046,z),.046,c)
def leaf(p,d,w,c):
    axis=V(d)
    lathe(p,[(0,.02),(.31,.81),(.58,1),(.88,.51),(1,.008)],c,6,(w,w*.44,axis.length),axis.to_track_quat('Z','Y').to_euler())
    rod(p,V(p)+axis*.86,.022,edge,.006)

# A dragon egg, each scale individually set into a hammered gold cage.
part('DragonEgg')
lathe((0,0,0),[(-.92,.18),(-.77,.47),(-.35,.64),(.12,.61),(.58,.45),(.9,.17),(1,.02)],'7b171e',16)
for j,(z,r,w) in enumerate([(-.52,.57,.217),(-.22,.625,.244),(.09,.616,.227),(.39,.52,.195),(.65,.39,.158),(.84,.235,.1)]):
    for i in range(10):
        a=(i+.5*(j%2))*tau/10
        lathe(radial(a,r,z),[(-1,.025),(-.15,1),(.5,.92),(1,.12)],['*ed4921','*c62125','*ff6c25'][(i+j)%3],6,(w,.083,w*1.22),(.14*j-.22,0,a))
for i in range(5):
    a=i*tau/5
    curve([radial(a,r,z) for r,z in [(.28,-.88),(.64,-.59),(.749,-.21),(.713,.15),(.56,.48),(.33,.81),(.05,.99)]],[.083,.052,.041,.032,.027,.024,.012],gold)
    gem(radial(a,.735,-.18),.12,sun)
lathe((0,0,0),[(-1,.34),(-.93,.45),(-.87,.35),(-.7,.56)],black)
for z,r in [(-.94,.45),(-.71,.55),(-.63,.61)]:loops(z,r,.043)
gem((0,0,1.01),.127,sun)

# A hollow bow, a hanging star and a stepped bit.
part('VaultKey')
for y in [-.055,.055]:ring((0,y,.57),.46,.084,gold,True,12)
ring((0,0,.57),.343,.034,edge,True,12)
for i in range(8):
    a=i*pi/4
    pin((.462*sin(a),-.089,.57+.462*cos(a)),.093,jade if i%2 else ruby)
gem((0,0,.56),.297,jade)
rod((0,0,-1.14),(0,0,.12),.112,brass)
for z in [-1.1,-.56,-.48,-.13,-.05,.065]:loops(z,.135,.044)
for i in range(3):box((.235,0,-.99+i*.148),(.53 if i!=1 else .27,.165,.133),gold)
for d in D:
    curve([(d*.18,0,.12),(d*.34,0,.013),(d*.39,0,-.118),(d*.3,0,-.155),(d*.266,0,-.094)],.049,edge)

# A stoppered draught in a cage of leaves.
part('BriarFlask')
lathe((0,0,0),[(-.84,.34),(-.72,.59),(-.48,.717),(-.05,.74),(.2,.59),(.39,.3),(.71,.255)],'*158064',12)
for i in range(12):
    a=tau*i/12
    lathe(radial(a,.679,-.28),[(-1,.01),(-.5,.92),(.14,1),(1,.02)],'*96f543' if i%2 else '*3dcc78',6,(.185,.127,.46),(.1,0,a))
    curve([radial(a+.3*z,r,z) for z,r in [(-.82,.46),(-.6,.68),(-.12,.775),(.18,.64),(.43,.28)]],.024,gold)
for z,r in [(-.83,.46),(-.76,.54),(.44,.281),(.61,.297),(.7,.32)]:loops(z,r,.048)
lathe((0,0,0),[(.66,.2),(.93,.231)],'ac5d36')
gem((0,0,.995),.14,'!c3ff64')
pin((0,-.738,-.156),.181,'!e4ff89')
for d in D:
    leaf((0,0,.57),(.56*d,-.12,.295),.148,'659625')
    leaf((.06*d,0,.59),(.38*d,.21,.49),.11,'97c725')

part('GhostCrown')
lathe((0,0,0),[(-.56,.8),(-.44,.856),(-.16,.84),(.04,.87)],black,24)
for z,r in [(-.57,.815),(-.46,.86),(-.108,.866),(.026,.879)]:loops(z,r,.047)
settings(16,.867,-.288,violet)
for i in range(8):
    a=tau*i/8
    h=.79 if i%2==0 else .448
    lathe(radial(a,.848,0),[(-.104,.384),(.108,.267),(.62*h,.121),(h,.018)],gold,4,(1,.36,1),(.207,0,a))
    ball(radial(a,.85+h*.2,h),.083,edge)
    gem(radial(a,.978,.16),.2,violet)
gem((0,0,.332),.504,'*994cfa')

part('TideDial')
for y in [-.1,.1]:
    ring((0,y,0),.862,.095,brass,True,32)
    ring((0,y,0),.747,.043,edge,True,32)
for i in range(16):
    a=i*tau/16
    box((.867*sin(a),0,.867*cos(a)),(.086,.307,.191),gold,.018,(0,a,0))
    if not i%4:
        lathe((.891*sin(a),0,.891*cos(a)),[(-.2,.137),(.045,.18),(.298,.008)],sky,4,(1,1,1),(0,a,0))
    else:pin((.863*sin(a),-.16,.863*cos(a)),.058,jade)
for j in range(3):
    curve([(.068*i*sin(i*.38+j*tau/3),.04,.068*i*cos(i*.38+j*tau/3)) for i in range(1,12)],[.008*i for i in range(1,12)],'*166de8')
for i in range(4):
    a=i*pi/2+.47
    rod((0,-.217,0),(.69*sin(a),-.217,.69*cos(a)),.141,ivory if i%2 else mint,.006,4)
pin((0,-.244,0),.215,'*1fcaff')

part('SilkBrooch')
ball((0,0,.311),(.445,.414,.57),black,10,8)
ball((0,-.28,.327),(.351,.23,.448),'*137a89',10,6)
ring((0,-.442,.363),.252,.029,gold,True,8)
gem((0,-.523,.37),.217,jade)
ball((0,0,-.317),(.31,.29,.32),brass)
for d in D:
    for i in range(4):
        z=.26-i*.18
        curve([(.199*d,.034,z),((.58+.058*(i%3))*d,.024,z+.22),((.875+.17*sin(i*pi/3))*d,-.06,.816-i*.45),((.61+.22*sin(i*pi/3))*d,-.23,1.035-i*.67)],[.078,.067,.05,.006],gold if i%2 else silver)
        ball(((.58+.058*(i%3))*d,.024,z+.22),.089,black)
    for j in range(2):pin((d*(.086+.134*j),-.265+j*.052,-.37+.09*j),.075,mint)
    curve([(.16*d,-.085,-.48),(.198*d,-.1,-.676),(.071*d,-.164,-.784)],[.062,.045,.002],edge)
gem((0,0,.963),.193,mint)

# A perpetual sunrise, with offset rays on both faces.
part('ForgeSun')
for i in range(16):
    a=i*tau/16
    lathe((.601*sin(a),0,.601*cos(a)),[(-.14,.131),(.053,.174),(.55 if i%2==0 else .326,.006)],edge if i%2==0 else brass,4,rot=(0,a,0))
for d in D:
    for r,w in [(.598,.055),(.482,.043)]:ring((0,.117*d,0),r,w,gold,True,24)
    for i in range(8):
        a=tau*i/8
        ball((.55*sin(a),d*.166,.55*cos(a)),.061,ruby)
ball((0,0,0),(.493,.273,.493),'*ff6413',12,6)
for d in D:
    for i in range(4):
        a=i*pi/2
        rod((0,.28*d,0),(.381*sin(a),d*.236,.381*cos(a)),.096,sun,.004,4)

part('RimeHourglass')
for d in D:
    lathe((0,0,0),[(.013,.093),(.499,.514),(.702,.54),(.762,.476)],'*449de0',10,rot=(pi*(d<0),0,0))
    for z,r in [(.087,.159),(.68,.57),(.789,.665),(.87,.654)]:loops(d*z,r,.046,silver)
    lathe((0,0,.83*d),[(-.065,.633),(.065,.633)],black)
    for j in range(8):
        a=tau*j/8
        leaf(radial(a,.571,d*.708),(.016*sin(a),-.016*cos(a),-.266*d),.078,mint)
    gem((0,0,d*.93),.188,sky)
    settings(10,.648,.826*d,sky)
for p in arc(0,.607,4):
    x,y,_=p
    rod((x,y,-.79),(x,y,.79),.044,silver)
    for z in [-.59,.59,0]:gem((x,y,z),.109,edge)
loops(0,.139,.047)

part('WorldSeed')
lathe((0,0,0),[(-.972,.027),(-.69,.425),(-.38,.576),(.039,.61),(.355,.412)],'*a6cd30',10)
for i in range(10):
    a=i*tau/10
    curve([radial(a+z*.55,r,z) for z,r in [(-.953,.124),(-.592,.519),(-.148,.63),(.14,.556)]],[.043,.056,.042,.077],gold)
lathe((0,0,0),[(.063,.658),(.164,.695),(.34,.51),(.46,.22)],'663122',14)
loops(.076,.683,.054);settings(14,.64,.216,sun)
curve([(0,0,.357),(.112,.04,.666),(-.075,0,.839),(-.242,.023,.933)],[.105,.078,.047,.011],gold)
for i in range(7):
    a=i*tau/7
    leaf((.05,0,.551),radial(a,.71,.16+.21*(i%2)),.178,'*3bb447' if i%2 else '*a0d724')
gem((-.253,0,.957),.107,sun)
