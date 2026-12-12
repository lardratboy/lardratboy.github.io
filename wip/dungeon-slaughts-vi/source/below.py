"""Three vault interiors. Blender faces south. Reels pivot around their local X axes."""
from pathlib import Path
base=Path(__file__).resolve().parent
exec((base/'sculpt.py').read_text().split("names=['vault'")[0])
parts={};random.seed(911)
aqua='!54ffe5';rose='!fc6b95';lemon='!ffe682';leaf='6fe483';copper='+d16c39';ruby='e72f50'
def post(x,y,z,h,r,c,t=None,n=9):rod((x,y,z),(x,y,z+h),r,c,t,n)
def coin(x,y,z,r=.25):
    post(x,y,z,.083,r,pick([gold,edge,copper]),n=10)
    ring((x,y,z+.083),r*.68,r*.06,edge,n=10)
def fungus(x,y,z,r,c):
    post(x,y,z,r*1.1,r*.3,bone,r*.17)
    lathe((x,y,z),[(.86*r,.27*r),(r,r),(1.2*r,r),(1.6*r,.61*r),(1.78*r,.14*r)],c,10)
    ring((x,y,z+1.04*r),r,.06*r,rose,n=10)
    for i in range(6):
        t=tau*i/6
        ball((x+.71*r*cos(t),y+.71*r*sin(t),z+1.51*r),(.116*r,.116*r,.087*r),lemon,6,3)
def wheel(x,y,z,r):
    for j in range(12):
        a=tau*j/12
        p=(x+r*sin(a),y,z+r*cos(a))
        box(p,(r*.27,.23,r*.39),copper,.04,(0,a,0))
        if j%2:rod((x,y,z),p,.07*r,edge)
    ring((x,y,z),r*.91,.134*r,gold,True)
    ring((x,y-.1,z),r*.81,.038*r,edge,True)
    ball((x,y-.11,z),.28*r,fire)
def door(x,y,z,r):
    box((x,y,z+r*.67),(2*r,.19,r*1.34),ink)
    ball((x,y,z+1.33*r),(r,.11,r),ink,14,7)
    for s in D:post(x+s*r,y-.1,z,r*1.33,.086,gold)
    curve([(x+r*cos(i*pi/14),y-.1,z+r*1.33+r*sin(i*pi/14)) for i in range(15)],.086,edge)
    for k in range(-3,4):post(x+r*.27*k,y-.139,z,r*(1.32+sqrt(1-(k*.27)**2)),.117*r,'712a39',n=5)
    ring((x,y-.27,z+.94*r),.28*r,.063,gold,True)
    gem((x,y-.31,z+.94*r),r*.21,aqua)
def symbol(k):
    if k==0:
        ball((0,0,0),(.255,.093,.255),gold,12,6)
        ring((0,-.062,0),.212,.027,edge,True,12)
        box((0,-.094,0),(.157,.04,.157),lemon,.01,(0,pi/4,0))
    if k==1:
        lathe((0,0,0),[(-.31,.016),(-.05,.19),(.13,.21),(.3,.014)],'*35e0f7',6,(1,.71,1))
        rod((-.1,-.131,.13),(0,-.13,.24),.019,mint)
    if k==2:
        curve([(-.24,0,-.19),(-.06,0,.106),(.22,0,.25)],[.027,.154,.015],leaf)
        rod((-.18,-.127,-.12),(.18,-.116,.22),.027,'!affd56')
    if k==3:
        rod((0,0,.21),(0,0,-.18),.15,bone,.182,7)
        lathe((0,0,0),[(0,.29),(.13,.24),(.27,.06)],'f13d6f',9)
        for s in D:ball((s*.103,-.18,.121),.061,light,5,3)
        for s in D:ball((s*.062,-.16,-.092),.031,ink,5,3)
    if k==4:
        post(0,0,-.169,.19,.221,'e7a12d',.256,n=8)
        for s in [-1,0,1]:rod((s*.15,0,-.06),(s*.236,0,.27-.1*abs(s)),.117,edge,.014,6)
        gem((0,-.238,-.04),.111,ruby)
    if k==5:
        ball((0,0,0),(.217,.134,.269),'fa4e28',8,5)
        for s in D:
            rod((s*.093,0,.107),(s*.251,0,.286),.088,bone,.009,6)
            ball((s*.083,-.133,.049),(.048,.04,.06),lemon,6,3)
        ball((0,-.14,-.076),(.154,.081,.098),'ffa637',7,4)
def drum(name,theme):
    # Assemble the six embossed faces around a hexagonal drum.
    part(name)
    for i in range(6):
        n0=len(group[0])
        box((0,0,0),(.762,.08,.739),theme,.035)
        for s in D:box((s*.368,-.044,0),(.025,.028,.62),brass,.01)
        symbol(i)
        R=Matrix.Rotation(i*pi/3,3,'X')
        for n in range(n0,len(group[0])):group[0][n]=R@(group[0][n]+V((0,-.655,0)))
drum('Drum','201830')
part('Lookout')
for r in [3.81,4.25]:ring((0,0,0),r,.122,edge,n=44)
for j in range(18):
    a=j*tau/18
    box((4.04*cos(a),4.04*sin(a),0),(.47,.17,.18),gold,.04,(0,0,a))
    gem((4*cos(a),4*sin(a),-.1),.12,aqua)
part('Spindle')
wheel(0,0,0,1.06)
part('Coffer')
for i in range(5):
    for j in range(6):
        x=(j-2.5)*.23
        for n in range(random.randint(1,7)):coin(x,i*.2,n*.087,.165)
part('Hatch')
door(0,0,0,.66)
for k in [7,0,2]:
    dye={7:'822e40',0:'226055',2:'4a3859'}[k]
    trim={7:edge,0:'+80bb68',2:copper}[k]
    shine={7:lemon,0:'!fd82bf',2:aqua}[k]
    part('Cabinet'+str(k))
    box((0,.18,0),(2.975,1.01,1.52),dye,.124)
    for s in D:
        box((s*1.308,-.51,0),(.31,.59,1.4),trim,.062)
        box((s*1.31,-.82,0),(.188,.05,.84),dark)
        gem((s*1.31,-.884,0),.143,shine)
        for v in D:
            box((s*1.312,-.71,v*.61),(.31,.31,.213),gold,.051)
            ball((s*1.312,-.878,v*.61),.061,edge,5,3)
        box((0,-.56,s*.555),(2.55,.71,.258),dark,.06)
        box((0,-.947,s*.455),(2.42,.067,.057),trim)
        box((0,-.9,s*.672),(2.8,.12,.069),gold)
        box((s*.393,-.89,0),(.05,.12,.9),brass)
    part('Hall'+str(k))
    # A vaulted chamber with an open eye in the ceiling.
    for j in range(12):
        for i in range(8):
            box(((i-3.5)*2.4+(j%2)*1.2,4.36,-3.64+j*1.03),(2.39,1,1.02),pick(['#29253b','#342a43','#413148','#282234']),.067)
    # A raised runner, inlaid diamonds and twin standards frame the approach.
    for i in range(10):
        box((0,4-i*1.48,-3.9),(21,1.46,.37),'#36283b')
        box((0,4-i*1.48,-3.71),(20,.033,.02),brass)
    for i in range(3):
        box((0,-10.35-.5*i,-4.02-.20*i),(13-i*1.33,.55,.31),dark)
        box((0,-10.55-.5*i,-3.87-.20*i),(13-i*1.33,.12,.06),trim)
    box((0,-4.39,-3.66),(6.43,11.26,.10),dye)
    for y in [-3,-5.57,-8.14]:
        box((0,y,-3.602),(1.73,1.73,.032),trim,.016,(0,0,pi/4))
        box((0,y,-3.58),(1.55,1.55,.033),dye,.016,(0,0,pi/4))
        box((0,y,-3.55),(.41,.41,.033),edge,.016,(0,0,pi/4))
    for s in D:
        for x in [2.82,3.12]:
            box((s*x,-4.39,-3.586),(.071,11.26,.022),trim)
        for i in range(15):
            box((s*2.01,-1-i*.63,-3.59),(.19,.19,.023),gold,.01,(0,0,pi/4))
        x=s*7.81
        rod((x-1.05,-2.65,6.63),(x+1.05,-2.65,6.63),.08,edge)
        box((x,-2.65,4.91),(1.5,.06,3.4),dye)
        box((x,-2.65,3.21),(1.054,.056,1.054),dye,.01,(0,pi/4,0))
        for dx in [-.68,.68]:
            box((x+dx,-2.69,4.91),(.065,.034,3.38),trim)
        box((x,-2.7,4.58),(.85,.041,.85),trim,.01,(0,pi/4,0))
        box((x,-2.74,4.58),(.66,.041,.66),dark,.01,(0,pi/4,0))
        gem((x,-2.78,4.58),.327,shine)
    for s in D:
        box((s*10,-2,1.33),(1,14,11),'#2c223a')
        for j in range(5):
            y=3-j*2.3
            post(s*8.47,y,-3.8,10.73,.77,'#51405a',.56)
            for z in [-3.47,-2.51,3.15,5.68]:
                post(s*8.47,y,z,.26,.83,brass)
            gem((s*8.47,y-.71,2),.354,shine)
        for x in [5.32,6.94]:
            post(s*x,1.1,-3.75,7.12,.41,dye)
            for z in [-3,-2.77,1.97,2.28,3.34]:
                post(s*x,1.1,z,.22,.58,trim)
            gem((s*x,1.1,4.01),.61,shine)
        for j in range(12):
            a=pi*j/23
            box((s*6.95*cos(a),1.1,1.76+4.55*sin(a)),(.68,.8,.653),pick([dark,dye,brass]),.055,(0,-s*a,0))
        for j in range(4):
            z=3.87+.72*j
            rod((s*(1.87+.2*j),.88,z),(s*(1.87+.2*j),.88,6.73),.028,brass)
            gem((s*(1.87+.2*j),.88,z),.207,shine)
    for r in [1.21,1.41,2.04]:ring((0,2.4,3.5),r,.065,gold if r!=1.41 else shine,True,32)
    for i in range(12):
        t=tau*i/12
        gem((1.71*cos(t),2.28,3.51+1.71*sin(t)),.162,shine)
    box((0,0,-2.66),(9.88,2.32,.4),dark,.115)
    box((0,-1.18,-2.57),(9.83,.1,.13),trim)
    if k==7:
        for s in D:
            for j in range(5):
                x=s*(5.24+.41*j)
                h=random.randint(6,26)
                for i in range(h):coin(x,-.28,-3.45+i*.086,.34)
            for i in range(3):
                post(s*(2.91+i*.59),.5,2.24,.89+i*.103,.29,brass)
                gem((s*(2.91+i*.59),.5,3.34+i*.14),.39,fire)
            for i in range(16):coin(s*rnd(1.6,4.66),rnd(-.72,.28),rnd(2.44,2.72))
        door(-5.91,-.19,-2.32,.9)
    if k==0:
        for s in D:
            for i in range(8):
                fungus(s*rnd(4.88,7.43),rnd(-1,.89),rnd(-3.5,1),rnd(.42,1.57),pick(['9558d8','eb386a','428afb']))
            for j in range(3):fungus(s*(2.3+j*.79),.44,2.32,.81-.14*j,'c2488d')
        fungus(0,.4,2.4,1.27,'e73677')
        for s in D:ball((s*.12,.064,3.17),(.062,.04,.163),ink)
    if k==2:
        for s in D:
            for j in range(4):
                x=s*(5.25+j*.58)
                curve([(x,0,-3.46),(x,-.46,j-1.48),(x+.47*s,-.46,j-.91),(x+.47*s,-.05,4)],.19,copper)
                ring((x,0,-2.63),.23,.057,gold)
            wheel(3.36*s,.52,3.01,.78)
            wheel(4.31*s,.58,2.64,.43)
        box((0,.12,2.59),(2.3,.9,.42),brass,.08)
        for j in range(7):
            x=(j-3)*.27
            gem((x,0,2.94),.38,fire)
export('below')
runpy.run_path(str(base/'pack.py'))['pack'](root/'models')
