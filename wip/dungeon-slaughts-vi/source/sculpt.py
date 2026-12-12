"""Build the Eldritch Vault kit in Blender. See README for exports and axes."""
import bpy, random, runpy, sys
from math import *
from mathutils import Vector as V, Matrix, Euler
from mathutils.bvhtree import BVHTree
from pathlib import Path

root = Path(__file__).resolve().parents[1]
random.seed(719)
pick=random.choice
rnd=random.uniform
D=(-1,1)
gold='+e5a342'; edge='+ffd171'; brass='+936039'; dark='+443448'; iron='+7b8599'; ink='191529'
bone='ffdfa5'; fire='!ffab20'; light='!fff68b'; mint='!71fffc'
slates=['#61576a','#504c61','#58536a','#6d616c','#5a5163']
stones=['#8c7982','#776577','#867482','#89788c','#71677a']
colors=['c62028','8d2e94','458629','6e2498','1652a2','57203c','a72912','2e7fb5','779426']
M=Matrix.Identity(4)
def space(x=0,y=0,z=0,a=0,s=1):
    global M
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(a,4,'Z')@Matrix.Scale(s,4)
def part(name):
    global group
    group=parts.setdefault(name,([],[],[],[]))
def layer(rings,c,caps=True):
    v,f,co,kind=group
    n=len(rings[0]); i=len(v)
    rgb=tuple((b/255)**2.2 for b in bytes.fromhex(c[-6:]))+(1,)
    for j,row in enumerate(rings):
        for p in row:
            v.append(M@V(p));co.append(rgb);kind.append({'#':.25,'+':.5,'!':.75,'*':1}.get(c[0],0))
        if j:
            for k in range(n):
                a=i+k; b=i+(k+1)%n
                f.append((a-n,b-n,b,a))
        i+=n
    if caps:
        f.append(tuple(reversed(range(i-n*len(rings),i-n*len(rings)+n))))
        f.append(tuple(range(i-n,i)))
def box(p,size,c,b=.03,rot=(0,0,0)):
    x,y,z=(w*.5 for w in size); b=min(x*.75,y*.75,z*.75,b); R=Euler(rot).to_matrix()
    rings=[]
    for h,cut in [(-z,b),(-z+b,0),(z-b,0),(z,b)]:
        a=x-cut; d=y-cut; t=b*(.38 if cut else 1)
        rings.append([V(p)+R@V((u,v,h)) for u,v in [(-a+t,-d),(a-t,-d),(a,-d+t),(a,d-t),(a-t,d),(-a+t,d),(-a,d-t),(-a,-d+t)]])
    layer(rings,c)
def lathe(p,profile,c,n=12,scale=(1,1,1),rot=(0,0,0)):
    R=Euler(rot).to_matrix(); x,y,z=scale
    layer([[V(p)+R@V((x*r*cos(t*tau/n),y*r*sin(t*tau/n),z*h)) for t in range(n)] for h,r in profile],c)
def ball(p,r,c,n=9,m=6,rot=(0,0,0)):
    lathe(p,[(sin(a),cos(a)) for a in [-1.49+2.98*i/m for i in range(m+1)]],c,n,(r,r,r) if isinstance(r,(int,float)) else r,rot)
def rod(a,b,r,c,t=None,n=8):
    vec=V(b)-V(a)
    lathe(a,[(0,r),(vec.length,r if t is None else t)],c,n,rot=vec.to_track_quat('Z','Y').to_euler())
def curve(ps,r,c,n=6):
    ps=list(map(V,ps)); rows=[]; up=V((0,0,1))
    for i,p in enumerate(ps):
        d=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized()
        if abs(up.dot(d))>.97: up=V((1,0,0))
        u=up.cross(d).normalized(); up=d.cross(u)
        radius=r[i] if isinstance(r,list) else r
        rows.append([p+(u*cos(a*tau/n)+up*sin(a*tau/n))*radius for a in range(n)])
    layer(rows,c)
def ring(p,r,w,c,vertical=False,n=24):
    curve([(p[0]+r*cos(i*tau/n),p[1]+(0 if vertical else r*sin(i*tau/n)),p[2]+(r*sin(i*tau/n) if vertical else 0)) for i in range(n+1)],w,c,5)
def gem(p,r,c):
    x,y,z=p
    lathe(p,[(-1,.02),(-.25,.7),(.34,.66),(1,.01)],c,6,(r,r,r))
def torch(x,y,h):
    rod((x,y,h-1.45),(x,y,h-.28),.07,brass,.11)
    lathe((x,y,h),[(-.72,.12),(-.52,.23),(-.47,.23),(-.44,.2),(-.28,.29),(-.19,.31)],gold,9)
    ring((x,y,h-.34),.26,.043,dark,False,10)
    for i in range(4):
        a=x+.13*cos(i*2); b=y+.13*sin(i*2)
        curve([(a,b,h-.21),(a,b,h+.06),(a+.09,b+.03,h+rnd(.26,.56))],[.105,.085,.004],fire,5)
    ball((x,y-.12,h),(.135,.13,.29),light,7,4)
def build_shell():
    part('Stone')
    box((0,0,-.37),(6.77,6.77,.32),dark,.095)
    box((0,0,-.35),(6.8,6.8,.07),brass)
    for i in range(8):
        for j in range(8):
            box(((i-3.5)*.85,(j-3.5)*.85,-.15),(.844,.844,.3),pick(stones),rnd(.026,.062))
    for i in range(10):
        for side in [0,1]:
            a=-3.4 if side==0 else -2.96
            end=3.4 if side else 2.96
            while a<end-.01:
                w=min(end-a,rnd(.78,1.49))
                if end-a-w<.5:w=end-a
                d=rnd(.413,.474)
                box((-3.18,a+w/2,.305+i*.61) if not side else (a+w/2,3.18,.305+i*.61),(d,w-.009,.607) if not side else (w-.009,d,.607),pick(slates),rnd(.035,.06))
                a+=w
        box((-3.17,3.17,.305+i*.61),(.47,.47,.603),pick(stones),.04)
    for i in range(10):
        box((-3.18,i*.68-3.06,6.19),(.5,.67,.215),pick(stones))
        if i:box((i*.68-3.06,3.18,6.19),(.67,.5,.215),pick(stones))
    for x,y in [(-3.14,-3.14),(3.14,3.14),(-2.88,2.88)]:
        for i in range(7):box((x,y,.42+.866*i),(.61,.61,.861),pick(stones),.065)
        for z in [.18,.49,5.64,5.97]:
            box((x,y,z),(.71,.71,.21),brass if z in [.49,5.64] else dark)
        box((x,y,6.18),(.73,.73,.29),pick(stones),.06)
    # Brass reel bezel. Coordinates shared with the interactive display.
    box((-2.795,-.25,3.55),(.35,5.06,3.47),dark,.12)
    for d in D:
        for z,w,c in [(1.60,.18,gold),(1.78,.11,brass),(1.49,.045,edge)]:
            box((-2.56,-.25,3.55+z*d),(.29,5.01,w),c)
        for a,w,c in [(2.34,.19,gold),(2.48,.11,brass),(2.26,.04,edge)]:
            box((-2.55,-.25+a*d,3.55),(.23,w,3.34),c)
        for e in D:
            p=(-2.39,-.25+2.34*d,3.55+1.6*e)
            box(p,(.18,.37,.37),edge,.048,(pi/4,0,0))
            ball((p[0]+.11,p[1],p[2]),.103,'b73124',6,4)
        for i in range(9):
            ball((-2.415,-.25+(i-4)*.49,3.55+1.6*d),.055,edge,5,3)
    for x in [-2.04,2.48]:
        box((x,2.81,3.45),(.47,.29,1.13),dark,.08)
        rod((x,2.87,3.13),(x,2.28,3.51),.085,brass)
        torch(x,2.32,4.31)
    # The hooded traveler has a local foot pivot.
    part('Pilgrim')
    for d in D:
        ball((.13*d,-.05,.12),(.105,.16,.12),dark,7,4)
    lathe((0,0,0),[(.17,.39),(.27,.38),(.68,.22),(.85,.31),(.96,.2)],'198997',10)
    for z,r in [(.23,.38),(.66,.24),(.89,.28)]:ring((0,0,z),r,.036,gold,False,12)
    ball((0,.015,1.22),(.451,.414,.45),'20698a',11,7)
    curve([(0,.02,1.35),(0,.19,1.62),(-.15,.38,1.65),(-.19,.43,1.46)],[.33,.19,.09,.01],'198997')
    ball((0,-.285,1.22),(.346,.208,.33),gold)
    ball((0,-.32,1.22),(.32,.199,.302),'141026')
    for d in D:
        ball((.123*d,-.513,1.24),(.042,.035,.077),light,7,4)
        ball((.32*d,-.11,.76),(.15,.15,.19),'225477')
        ball((.37*d,-.21,.685),.11,'a87345')
    rod((.405,-.23,.04),(.511,-.24,1.53),.047,brass)
    ring((.518,-.24,1.54),.146,.037,edge,True,12)
    gem((.518,-.24,1.54),.12,mint)
def banner(k):
    c=colors[k]
    rod((-1,2.63,5.81),(1.42,2.63,5.81),.067,gold)
    box((.2,2.71,4.25),(1.95,.087,3.08),c)
    for d in D:
        box((.2+d*.91,2.65,4.25),(.056,.03,3.06),gold)
        ball((.2+d*1.2,2.63,5.81),.108,edge,7,4)
    for i in range(9):
        h=.85-abs(i-4)*.14
        box((.2+(i-4)*.214,2.71,2.73-h/2),(.218,.09,h),c)
    ring((.2,2.59,4.54),.673,.039,gold,True)
    def emblem(path,w=.041,metal=edge):
        curve([(.2+x,2.54,4.54+z) for x,z in path],w,metal,6)
    if k==0:
        emblem([(0,-.52),(-.34,-.33),(-.43,.02),(-.28,-.067),(-.16,.22),(-.19,.49),(.14,.21),(.17,-.04),(.32,.18),(.42,-.19),(.24,-.45),(0,-.52)])
        gem((.2,2.491,4.357),.236,fire)
    elif k==1:
        emblem([(-.36,-.19),(-.48,.263),(-.192,.076),(0,.406),(.192,.076),(.48,.263),(.36,-.19),(-.36,-.19)])
        emblem([(-.34,-.33),(.34,-.33)])
        gem((.2,2.492,4.527),.112,'!f02a63')
    elif k==3:
        ball((.2,2.536,4.603),(.436,.108,.38),bone)
        box((.2,2.511,4.271),(.48,.111,.292),bone)
        for d in D:
            ball((.2+d*.176,2.429,4.601),(.123,.043,.104),ink)
            rod((.2+d*.072,2.439,4.138),(.2+d*.072,2.439,4.299),.025,ink)
    elif k==4:
        emblem([(.018*i*cos(i*.36),.018*i*sin(i*.36)) for i in range(32)],.034,mint)
    elif k==7:
        for i in range(6):
            a=i*pi/3
            for d in D:
                emblem([(r*cos(a)-t*sin(a),r*sin(a)+t*cos(a)) for r,t in [(0,0),(.55,0),(.313,0),(.444,d*.166)]],.027,mint)
    else:
        for d in D:emblem([(0,-.48),(.3*d,-.19),(.35*d,.165),(0,.54)])
        emblem([(0,-.56),(0,.29)],.029,'!d8ff74')
def coins():
    for i in range(165):
        a=rnd(0,tau); r=rnd(1.2,2.78)
        x,y=r*cos(a),r*sin(a)*.8
        lathe((x,y,.022),[(0,.124),(pick([.044,.063,.12,.24]) if r<2 else .052,.124)],pick([gold,edge,'+ffda53','+de7c17']),8,rot=(rnd(-.17,.17),rnd(-.22,.22),a))
        if i%12==0:gem((x,y,.145),.172,pick(['!3fffe5','!fa2666','!a756ff']))
def drake():
    coins()
    part('Guardian')
    red='ce3025'; ruby='922432'
    curve([(0,.74,.82),(1.35,.62,.62),(1.94,-.22,.45),(1.9,-1.04,.36),(1.4,-1.68,.29),(.58,-1.88,.235),(.18,-1.68,.21),(.57,-1.5,.26)],[.81,.63,.47,.36,.29,.206,.13,.016],red,11)
    ball((.24,.4,1.24),(1.33,1.24,1.13),ruby,14,9)
    for d in D:
        # Scalloped wing membrane, spar and fingers.
        tip=(1.55*d,.58,3.39)
        pts=[(.46*d,.29,1.72),(.92*d,.24,2.81),tip,(2.12*d,.64,3.0),(2.64*d,.5,2.04),(2.28*d,.552,2.18),(2.04*d,.48,1.32),(1.72*d,.56,1.79),(1.34*d,.33,1.07),(.87*d,.44,1.45)]
        for i in range(3,len(pts)):
            tri=[tip,pts[i],pts[(i+1)%len(pts)]]
            layer([tri,[(x,y+.07,z) for x,y,z in tri]],'ae1e30' if i%2 else '7c1628')
        curve(pts[:5],[.22,.14,.108,.081,.014],red)
        for i in [4,6,8,0]:rod(tip,pts[i],.07,'e75630',.014)
        rod(tip,(1.7*d,.6,3.74),.112,bone,.005)
        ball((d*.96,-.35,.66),(.49,.52,.57),red)
        ball((d*.91,-.83,.39),(.45,.535,.26),ruby)
        for j in range(3):
            x=.91*d+(j-1)*.21
            rod((x,-1.13,.437),(x,-1.55,.24),.119,bone,.012)
    curve([(.1,.3,1),(-.36,-.24,1.63),(-.54,-.56,2.38)],[.78,.65,.57],red,12)
    for i in range(4):ball((-.32,-.72-i*.072,1+i*.24),(.54,.23,.185),'f39b44')
    ball((-.56,-.52,2.51),(.96,.77,.8),red,12,8)
    ball((-.62,-1.34,2.176),(.62,.59,.29),'782030')
    ball((-.62,-1.43,2.3),(.583,.596,.166),'!ff5b16')
    ball((-.62,-1.38,2.52),(.666,.652,.343),'ee5527',12)
    for d in D:
        x=-.56+d*.565
        curve([(x,-.27,2.91),(x+d*.22,-.06,3.406),(x+d*.31,.31,3.608),(x+d*.23,.62,3.91)],[.259,.175,.11,.008],bone,9)
        for j in range(3):rod((x,-.65,2.26+j*.24),(x+.81*d,-.26,2.17+j*.41),.22,ruby,.006)
        ball((x,-1.11,2.79),(.276,.144,.224),ink)
        ball((x,-1.201,2.795),(.21,.105,.157),light)
        ball((x-.02,-1.306,2.79),(.044,.025,.129),ink,6,4)
        rod((x-d*.31,-1.28,2.88),(x+d*.34,-1.08,3.16),.129,ruby,.09)
        ball((-.62+d*.287,-1.93,2.653),(.12,.085,.09),ink)
        rod((-.62+d*.46,-1.78,2.467),(-.62+d*.472,-1.816,2.118),.089,bone,.012)
    for i in range(3):rod((-.55,-.9+i*.37,3.07),(-.55,-.62+i*.37,3.5+.11*i),.171,gold,.01)
def hoard():
    coins()
    box((0,0,.91),(3.49,1.95,1.57),'793238',.11)
    for i in range(4):box((0,-.984,.45+i*.322),(3.39,.051,.315),'99412c')
    for z in [.22,1.49,1.663]:box((0,0,z),(3.71,2.09,.16),gold,.041)
    for x in [-1.61,-.96,.96,1.61]:
        box((x,0,.94),(.202,2.106,1.42),gold)
        for j in range(4):ball((x,-1.066,.48+.29*j),.056,edge,6,4)
    for i in range(32):ball((rnd(-1.46,1.46),rnd(-.7,.7),1.71),(.27,.26,rnd(.14,.33)),pick([gold,edge,light]),7,4)
    part('Lid')
    box((0,0,1.84),(3.72,2.13,.186),edge)
    for j in range(11):
        a=(j+.5)*pi/11
        box((0,-.965*cos(a),1.84+.965*sin(a)),(3.47,.17,.295),'822b48' if j%2 else '922f47',.028,(-a,0,0))
    for x in [-1.64,-.94,0,.94,1.64]:
        curve([(x,-1.068*cos(i*pi/16),1.84+1.068*sin(i*pi/16)) for i in range(17)],.121,gold,8)
        for i in range(7):
            a=i*pi/7
            ball((x,-1.17*cos(a),1.84+1.17*sin(a)),.058,edge,6,3)
    for d in D:rod((1.65*d,0,1.84),(1.73*d,0,1.84),.97,'762631',n=16)
    for i in range(12):
        a=i*pi/6
        rod((0,-1.132,1.69),(.81*cos(a),-1.132,1.69+.81*sin(a)),.171,edge,.017)
    ball((0,-1.2,1.69),(.517,.213,.517),gold,12)
    ring((0,-1.36,1.69),.367,.046,edge,True)
    ball((0,-1.39,1.69),(.265,.178,.31),'!ff2067')
    gem((0,-1.561,1.735),.089,'!fffcc2')
def bottles():
    for z in [1.01,2.27,3.53,4.79]:
        box((.12,2.544,z),(3.3,.76,.156),'864227')
        box((.12,2.14,z),(3.39,.083,.084),brass)
        for j in range(5):
            x=-1.16+j*.644; c=pick(['!4ddf98','!d856ee','!57b3ff','!fc5050','!ffb929'])
            s=rnd(.67,1.1)
            c=c[1:]
            lathe((x,2.5,z+.09),[(0,.17),(.12,.238),(.35,.239),(.508,.092),(.65,.089)],c,7,(s,s,s))
            ball((x-.083,2.5-.22*s,z+.09+.33*s),(.039,.034,.086),'!fff5c0',6,3)
            ring((x,2.5,z+.09+.554*s),.102,.023,edge,False,8)
            rod((x,2.5,z+.09+.62*s),(x,2.5,z+.09+.76*s),.113,gold)
def brew():
    for d in D:
        for e in D:rod((d*.7,e*.69,.67),(d*.95,e*.89,.06),.157,brass,.094)
    lathe((0,0,0),[(.255,.69),(.511,1.22),(1.03,1.49),(1.49,1.434),(1.89,1.161),(2.04,1.24)],'+544258',18)
    for z,r in [(.48,1.18),(1.79,1.245),(2.02,1.31)]:
        ring((0,0,z),r,.085,gold)
    for d in D:
        ring((1.42*d,0,1.47),.384,.076,brass,True)
        for i in range(3):
            a=.39+i*.392
            ball((1.49*sin(a)*d,-1.49*cos(a),1.17),.094,gold,6,4)
    ring((0,-1.455,1.195),.427,.075,gold,True)
    gem((0,-1.53,1.195),.354,'!aaff39')
    part('Guardian')
    ball((0,0,2.027),(1.21,1.21,.134),'!7df012',16,5)
    for i in range(16):
        a=i*2.4; r=rnd(.16,1)
        ball((r*sin(a),r*cos(a),2.132),rnd(.09,.195),pick(['!e2ff3e','!87ff33']),7,5)
    for i in range(3):
        curve([(.405*sin(j*.54+i*3),.35*cos(j*.68+i*3),2.13+.126*j) for j in range(12+i*3)],[.142*(1-j/(12+i*3)) for j in range(12+i*3)],['!71ee18','!a2fc2b','!d2ff70'][i],5)
def court():
    box((0,.46,.44),(2.92,1.92,.83),dark,.12)
    box((0,1.08,2.12),(2.55,.43,3.61),brass,.09)
    box((0,.811,2.23),(2.11,.31,3.28),'5b246f',.129)
    for d in D:
        x=1.27*d
        box((x,.3,1.09),(.38,2.02,.411),gold)
        for y,h in [(-.59,1.63),(1,4.24)]:
            rod((x,y,.08),(x,y,h),.19,iron)
            for z in [.28,1.17,h]:ring((x,y,z),.21,.05,gold,False,10)
            gem((x,y,h+.224),.332,'!da61ff')
        rod((x,1,3.62),(0,1,4.701),.165,gold)
    part('Guardian')
    lathe((0,-.115,0),[(.077,1.232),(.21,1.25),(1.24,.91),(1.59,.5),(2.26,.83)],'792fa5',12)
    for i in range(7):
        a=(i-3)*.386
        curve([(sin(a)*r,-.115-cos(a)*r,z) for r,z in [(1.25,.153),(.944,1.22),(.553,1.6),(.84,2.25)]],.034,gold)
    for d in D:
        ball((d*.773,-.104,2.156),(.476,.573,.408),gold)
        rod((d*.85,-.21,2.15),(d*1.18,-.69,1.52),.254,'592186')
        for i in range(4):
            x=d*(1.048+.106*i)
            rod((x,-.62,1.59),(x,-.96,1.366),.067,bone)
    ring((0,-.1,2.282),.739,.123,edge)
    gem((0,-1,2.093),.264,'!de4bff')
    ball((0,-.14,2.978),(.828,.651,.767),bone,12,8)
    box((0,-.42,2.538),(.902,.65,.514),bone,.116)
    for i in range(5):box(((i-2)*.154,-.757,2.473),(.041,.061,.196),ink)
    for d in D:
        ball((.338*d,-.716,2.985),(.29,.152,.271),ink)
        ball((.338*d,-.857,2.989),(.128,.068,.119),'!ef62ff')
        rod((.045*d,-.849,3.103),(.623*d,-.76,3.302),.093,bone)
    gem((0,-.842,2.736),.123,ink)
    lathe((0,-.14,3.442),[(0,.747),(.123,.747),(.276,.852)],gold,12)
    for i in range(10):
        a=i*pi/5
        rod((.752*sin(a),-.14-.752*cos(a),3.662),(.94*sin(a),-.14-.94*cos(a),4.036+.27*(i%2==0)),.202,edge,.009,5)
        gem((.801*sin(a),-.14-.801*cos(a),3.642),.103,'!ce46ff')
def gate():
    for z,r in [(.11,2.12),(.32,1.93),(.51,1.816)]:
        lathe((0,.32,z),[(-.09,r),(.074,r),(.119,r-.09)],iron,16)
        ring((0,.32,z),r,.037,mint,False,16)
    for i in range(16):
        a=i*pi/8
        box((1.71*sin(a),.385,2.27+1.71*cos(a)),(.666,.679,.54),pick(stones),.063,(0,a,0))
        gem((1.721*sin(a),.019,2.27+1.721*cos(a)),.138,mint)
    ring((0,.388,2.27),1.46,.118,'!39bcff',True,40)
    ring((0,.028,2.27),1.51,.052,edge,True,40)
    for d in D:
        x=d*1.849
        lathe((x,-.61,0),[(0,.39),(.24,.4),(.329,.249),(1.36,.21),(1.45,.34),(1.55,.34)],iron,8)
        gem((x,-.61,1.87),.478,mint)
def spider():
    for i in range(8):
        x=rnd(-.8,1.49)
        ball((x,1.845,rnd(.325,.76)),(.333,.352,.53),bone)
    part('Guardian')
    ball((0,.519,1.6),(1.11,1.258,1.18),'+422445',12,8)
    for d in D:
        for j in range(4):
            p=(d*.47,.694-.425*j,1.264)
            q=(d*(1.49+.406*sin(j)),1.47-j*.976,1.863+.37*sin(j))
            end=(d*(1.937+.514*sin(j)),1.86-j*1.32,.043)
            curve([p,q,end],[.21,.17,.02],'+50304c',8)
            ball(q,.219,brass,7,4)
            rod(q,V(q).lerp(V(end),.2),.19,'c43d30',.149)
        curve([(0,-.17,2.466),(.506*d,.52,2.67),(0,1.23,2.466)],.112,'!ff2940')
        curve([(.338*d,-1.366,1.112),(.471*d,-1.688,.885),(.274*d,-1.693,.521)],[.158,.122,.009],bone)
    ball((0,-.953,1.362),(.92,.849,.732),'+362139',12,8)
    for d in D:
        for x,y,z,r in [(.282,-1.762,1.479,.203),(.659,-1.517,1.536,.126),(.485,-1.477,1.866,.094),(.21,-1.533,1.942,.088)]:
            ball((x*d,y,z),r,'!ff2a24',8,5)
            ball((x*d,y-.887*r,z+.04),r*.307,light,6,4)
def forge():
    lathe((0,0,0),[(0,1.212),(.19,1.195),(.267,.909),(1.105,.886)],'7a4337')
    for z in [.32,.88,1.06]:ring((0,0,z),.911,.074,brass)
    for z,w,h in [(1.21,2.39,.28),(1.514,1.31,.491),(1.849,2.536,.308),(2.12,2.947,.28)]:
        box((0,0,z),(w,1.183,h),iron if z>2 else dark,.083)
    rod((-1.26,0,2.012),(-2.32,0,2.21),.356,iron,.034)
    box((-.05,0,2.318),(2.408,.288,.123),fire)
    box((0,0,2.384),(1.89,.093,.031),light)
    part('Hammer')
    rod((.19,0,2.829),(2.21,0,3.505),.12,'87402b')
    box((.049,0,2.897),(.754,.886,1.107),iron,.098,(0,-.267,0))
    box((.049,0,2.897),(.805,.934,.457),gold,.045,(0,-.267,0))
def ice():
    part('Guardian')
    for i in range(22):
        a=i*2.4; r=sqrt(i)*.435
        h=4.03-r*1.37+rnd(-.49,.392); w=.61-r*.176
        p=(r*cos(a),r*sin(a),.063)
        axis=V((r*cos(a)*.369,r*sin(a)*.369,1)).normalized()
        rot=axis.to_track_quat('Z','Y').to_euler()
        lathe(p,[(-.322,w*.43),(.2,w*.92),(.74*h,w),(h,.004)],pick(['*1788ff','*29b8ff','*65ecff']),6,rot=rot)
        for j in [1,3,5]:
            side=rot.to_matrix()@V((w*cos(j*pi/3),w*sin(j*pi/3),0))
            curve([V(p)+side*.923+axis*.2,V(p)+side+axis*.74*h,V(p)+axis*h],.016,mint,4)
def moss(x,y,z,r):
    for i in range(8):
        ball((x+r*rnd(-.8,.8),y+r*rnd(-.6,.6),z+rnd(-.075,.064)),(.23,.206,.158),pick(['657e22','82ad28','b1cd36','426530']),7,4)
def golem():
    part('Guardian')
    rock=['#837360','#73675d','#a78e66','#887b63']
    for d in D:
        box((.623*d,0,.601),(.957,1.044,1.2),pick(rock),.247)
        box((.623*d,-.21,.264),(1.088,1.438,.55),pick(rock),.16)
        for x,y,z,w in [(1.356,.022,2.23,1.062),(1.7,-.252,1.52,.88),(1.843,-.766,.89,1.041),(1.832,-1.012,.437,.932)]:
            box((x*d,y,z),(w,w,w),pick(rock),.206,(.22,.2*d,.32*d))
        moss(1.33*d,0,2.798,.615)
        for j in range(3):box((d*1.83+.318*(j-1),-1.579,.36),(.298,.472,.499),pick(rock),.09)
    box((0,0,1.965),(2.178,1.614,1.78),pick(rock),.316)
    box((0,-.263,3.29),(1.532,1.458,1.274),pick(rock),.243)
    moss(0,-.353,3.953,.846)
    for d in D:
        box((.351*d,-.992,3.264),(.516,.116,.261),ink,.044,(0,-.188*d,0))
        box((.351*d,-1.061,3.285),(.368,.09,.127),'!cbff3d',.026,(0,-.188*d,0))
        box((.351*d,-1.022,3.501),(.756,.256,.237),pick(rock),.032,(0,-.21*d,0))
    ring((0,-.797,1.96),.623,.08,brass,True)
    curve([(.015*i*cos(i*.37),-.875,1.96+.015*i*sin(i*.37)) for i in range(35)],.049,'!beff2e')
def set_dressing(k):
    if k==2:bottles()
    elif k==5:
        for i in range(12):
            a=i*pi/6
            rod((0,2.38,3.542),(2.645*sin(a),2.596,3.542+2.58*cos(a)),.016,'d8ccd5',n=4)
        for j in range(5):ring((0,2.43,3.542),.576+.424*j,.013,'bdb6c7',True,12)
    elif k==6:
        ball((0,2.661,1.6),(1.29,.213,1.84),'!ff5113')
        for i in range(11):
            a=(i-5)*pi/11
            box((1.42*sin(a),2.41,1.972+1.42*cos(a)),(.395,.671,.514),pick(stones),.038,(0,a,0))
        for j in range(7):rod(((j-3)*.35,2.21,.05),((j-3)*.35,2.21,2.471),.067,dark)
        box((0,2.235,1.068),(2.881,.684,.382),iron)
        for x,z,r in [(-.69,4.927,.643),(.536,4.341,.565)]:
            ring((x,2.681,z),r,.09,brass,True)
            for i in range(10):
                a=i*pi/5
                box((x+r*sin(a),2.681,z+r*cos(a)),(.165,.214,.366),gold,.026,(0,a,0))
                if i%2:rod((x,2.681,z),(x+r*sin(a),2.681,z+r*cos(a)),.058,brass)
    else:banner(k)
    if k==7:
        for i in range(21):rod((-2.62+.26*i,2.503,6.09),(-2.62+.26*i,2.503,rnd(4.738,5.925)),.139,'*60cafa',.006,6)
    if k in (2,8):
        for i in range(9):
            x=rnd(-2.491,2.681)
            for j in range(random.randint(3,13)):
                d=(-1)**j
                ball((x+d*.108,2.593,6.022-.21*j),(.133,.064,.229),pick(['638221','538029','9fba33']),6,3,(0,-d*.73,0))
        for i in range(13):moss(rnd(-2.4,2.428),rnd(1.429,2.649),.101,.499)
    for i in range(37):
        x,y=rnd(-2.71,2.962),rnd(-2.94,2.89)
        if abs(x)+abs(y)>3.482:
            r=rnd(.072,.225)
            ball((x,y,.031),(r,r*.77,r*.716),pick(stones),6,3)
def export(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for key,(v,f,co,kind) in parts.items():
        m=bpy.data.meshes.new(key)
        m.from_pydata(v,[],f);m.update()
        ob=bpy.data.objects.new(key,m)
        bpy.context.collection.objects.link(ob)
        attr=m.color_attributes.new(name='Dye',type='FLOAT_COLOR',domain='POINT')
        uv=m.uv_layers.new(name='Finish')
        # Vertex occlusion is baked separately for each articulated part.
        tree=BVHTree.FromPolygons(v,f)
        directions=[V((cos(i*2.4)*sqrt(1-(i/9)**2),sin(i*2.4)*sqrt(1-(i/9)**2),i/9)) for i in range(1,10)]
        attr=m.color_attributes['Dye']
        for i,vert in enumerate(m.vertices):
            n=vert.normal
            R=n.to_track_quat('Z','Y')
            p=vert.co+n*.027
            hits=0
            for d in directions:
                dist=tree.ray_cast(p,R@d,.963)[3]
                if dist is not None:hits+=1-dist
            ao=1 if kind[i]==.75 else (1-.077*hits)**1.65
            attr.data[i].color=tuple(c*ao for c in co[i][:3])+(1,)
        for l in m.loops:uv.data[l.index].uv=(kind[l.vertex_index],0)
    bpy.ops.export_scene.gltf(filepath=str(root/'models'/(name+'.glb')),export_format='GLB',export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_animations=False)
names=['vault','ember','hoard','briar','hollow','tide','silk','cinder','rime','root']
if '--kingdoms-only' not in sys.argv and '--relics-only' not in sys.argv and '--coffer-only' not in sys.argv:
    parts={}
    build_shell()
    export('vault')
    for k,sculpt in enumerate([drake,hoard,brew,court,gate,spider,forge,ice,golem]):
        parts={}; space();part('Setting')
        set_dressing(k)
        space(.57,.43,0,.59 if k!=4 else pi/4)
        sculpt()
        export(names[k+1])
if '--kingdoms-only' not in sys.argv and '--coffer-only' not in sys.argv:
    parts={}; space()
    runpy.run_path(str(root/'source'/'relics.py'),init_globals=globals())
    export('relics')
if '--kingdoms-only' not in sys.argv and '--relics-only' not in sys.argv:
    parts={}; space(); random.seed(1029)
    runpy.run_path(str(root/'source'/'coffer.py'),init_globals=globals())
    export('coffer')
if '--relics-only' not in sys.argv and '--coffer-only' not in sys.argv:
    parts={}; space(); random.seed(915)
    runpy.run_path(str(root/'source'/'kingdoms.py'),init_globals=globals())
    export('kingdoms')
runpy.run_path(str(root/'source'/'pack.py'))['pack'](root/'models')
