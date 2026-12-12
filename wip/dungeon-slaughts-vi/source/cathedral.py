"""Clockwork Cathedral. Facing -Y in Blender, +Z in Three. All moving parts
are separate meshes at their pivots. Build with Blender -b -P source/cathedral.py."""
from pathlib import Path
base=Path(__file__).resolve().parent
exec((base/'sculpt.py').read_text().split("names=['vault'")[0])
random.seed(1412)
parts={}
night='151632'; enamel='18325a'; lapis='#243465'; trim='+c18143'; bronze='+674053'
jade='!47fce0'; pearl='!ffdb86'; lilac='!be91fe'; violet='49326c'
def disk(x,y,z,r,h,c,n=48):
    rod((x,y+h/2,z),(x,y-h/2,z),r,c,n=n)
def hoop(x,y,z,r,w,c,n=48):
    ring((x,y,z),r,w,c,True,n)
def spoke(x,y,z,t,r,l,w,c,h=.08):
    box((x+r*sin(t),y,z+r*cos(t)),(w,h,l),c,.016,(0,t,0))
def star(x,y,z,r,c,n=4):
    for i in range(n):
        t=i*tau/n
        rod((x,y,z),(x+r*sin(t),y,z+r*cos(t)),.19*r,c,.006,5)
def gear(name,teeth,c):
    part(name)
    for r,w,mat in [(.85,.093,c),(.71,.038,edge),(.26,.068,c)]:hoop(0,0,0,r,w,mat,teeth*2)
    for j in range(teeth):
        a=j*tau/teeth
        spoke(0,0,0,a,.941,.166,2.61/teeth,c,.17)
        if j%3==0:
            spoke(0,0,0,a,.47,.574,.095,c,.11)
            disk(.846*sin(a),-.102,.846*cos(a),.044,.044,bronze,7)
    disk(0,0,0,.213,.21,bronze,12)
    disk(0,-.12,0,.14,.047,gold,10)
    disk(0,-.159,0,.084,.06,jade,8)
gear('WheelSun',24,gold)
gear('WheelMoon',18,'+c87456')
part('Bob')
for s in D:
    rod((s*.11,0,0),(s*.11,0,-6.87),.055,gold)
disk(0,0,0,.34,.21,edge)
for z in [-.7,-1.1,-5.58,-5.95]:
    box((0,0,z),(.49,.23,.14),trim)
disk(0,0,-6.92,.89,.26,bronze)
hoop(0,-.18,-6.92,.82,.097,edge)
hoop(0,-.22,-6.92,.62,.042,jade)
star(0,-.27,-6.92,.57,pearl,8)
gem((0,-.25,-7.99),.244,jade)
for name,length,c in [('Minute',5.16,jade),('Hour',4.2,pearl)]:
    part(name)
    box((0,0,(length-1.61)/2),(.129,.1,length+1.13),gold)
    box((0,-.062,(length-1.25)/2),(.051,.038,length+.76),c)
    hoop(0,0,-1.69,.25,.07,edge,16)
    for s in D:
        curve([(0,0,length-.78),(s*.23,0,length-.44),(0,0,length)],.062,edge)
    gem((0,0,length-.43),.18,c)
part('Orbit')
for t,r,c in [(0,.455,pearl),(pi,.38,jade)]:
    x,z=4.62*sin(t),4.62*cos(t)
    disk(x,0,z,r,.11,c,18)
    hoop(x,-.08,z,r+.11,.055,gold,28)
    if t==0:
        for j in range(12):spoke(x,0,z,j*tau/12,.69,.27,.07,edge)
    else:
        disk(x+.16,-.089,z+.13,r*.91,.033,enamel,20)
        star(x+.22,-.12,z+.17,.19,pearl)
# Deep sapphire clock case, engraved Roman hours and a gilded minute chapter.
part('Hall1')
disk(0,2.67,0,6.49,.6,bronze,96)
disk(0,2.29,0,6.19,.24,night,96)
disk(0,2.141,0,5.29,.09,enamel,96)
for r,w,c in [(6.47,.18,trim),(6.29,.086,edge),(6.16,.027,jade),(5.36,.05,gold),(5.19,.08,bronze),(4.57,.027,gold),(4.05,.047,trim),(2.27,.038,trim),(1.97,.025,jade)]:
    hoop(0,2.02,0,r,w,c,96)
for j in range(120):
    a=j*tau/120
    spoke(0,2.01,0,a,5.091,.31 if j%5==0 else .126,.054,edge if j%5==0 else gold)
    if j%2==0:spoke(0,2.26,0,a,6.53,.45,.243,trim,.4)
    if j%10==0:
        spoke(0,2.03,0,a,3.35,2.5,.032,trim)
        x,z=6.44*sin(a),6.44*cos(a)
        disk(x,1.82,z,.193,.15,bronze,12)
        gem((x,1.71,z),.15,jade)
    if j%10==5:star(5.74*sin(a),1.98,5.74*cos(a),.14,jade)
for h,label in enumerate(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']):
    a=h*tau/12
    for j,letter in enumerate(label):
        dx=.315*(j-(len(label)-1)/2)
        strokes={'I':[(0,0)],'V':[(-.137,0),(.137,0)],'X':[(-.137,.137),(.137,-.137)]}[letter]
        def tip(d,v):
            return ((dx+d)*cos(a)+(5.757+v)*sin(a),1.93,-(dx+d)*sin(a)+(5.757+v)*cos(a))
        for top,bottom in strokes:rod(tip(top,.264),tip(bottom,-.264),.049,pearl,n=6)
        if letter=='I':
            for z in [-.264,.264]:rod(tip(-.092,z),tip(.092,z),.041,gold,n=6)
for j in range(92):
    a=rnd(0,tau);r=rnd(1.37,4.9)
    star(r*sin(a),2.021,r*cos(a),rnd(.042,.137),pick([lilac,pearl,jade]))
# Gothic glass set between paired stone piers. Each jewel pane is solid.
glass=['!138ab8','!413fa4','!7041c1','!cc4984','!168cb8','!58cee5','!2a6ca6']
def lancet(x,y,z,w,h):
    box((x,y,z),(w,.21,h),night)
    for j in range(5):
        dx=(j-2)*w/5
        for i in range(12):
            t=(i+.5)/12
            if t>.78 and abs(j-2)>int((1-t)*13):continue
            box((x+dx,y-.17,z+(t-.5)*h),(w/5-.044,.13,h/12-.053),glass[(i+abs(j-2)*2)%7],.03)
        rod((x+dx-w/10,y-.28,z-h/2),(x+dx-w/10,y-.28,z+h/2),.039,bronze)
    for s in D:
        rod((x+s*w/2,y-.3,z-h/2),(x+s*w/2,y-.3,z+h*.27),.139,gold)
        curve([(x+s*w*.5*(1-t*t),y-.3,z+h*(.27+.25*t)) for t in [i/12 for i in range(13)]],.136,trim)
    r=.43*w
    for dz in [1.64,-1.89]:
        cz=z+dz
        disk(x,y-.34,cz,r,.11,night)
        for i in range(10):
            t=i*tau/10
            xx=x+r*.55*sin(t);zz=cz+r*.55*cos(t)
            disk(xx,y-.426,zz,.203*r,.055,jade if i%2 else lilac,7)
            rod((x+r*.21*sin(t),y-.46,cz+r*.21*cos(t)),(x+r*.88*sin(t),y-.46,cz+r*.88*cos(t)),.033,edge)
        hoop(x,y-.42,cz,r,.07,edge)
        star(x,y-.57,cz,.336*r,pearl,6)
box((0,5.8,1.3),(38,.64,22),night)
for s in D:
    for j in range(4):
        x=s*(7.05+2.87*j)
        lancet(x,4.11,1.22,2.4,14.28)
        for k in range(3):
            xx=x+s*(1.44+.3*(k-1))
            rod((xx,3.64,-7.25),(xx,3.64,10.55),.21,lapis if k!=1 else violet)
            for z in [-5.84,-4.79,3.28,3.66,6.57,6.82]:
                rod((xx,3.64,z),(xx,3.64,z+.13),.24,trim)
    for j in range(3):
        x=s*(9.88+j*.48);y=1.21-j*2.91
        rod((x,y,-7.5),(x,y,12),.52,lapis)
        for z in [-6.86,-5.11,2.71,3.15,6.47,7.28]:
            rod((x,y,z),(x,y,z+.23),.59,trim)
        for dx in [-.41,0,.41]:
            xx=x+dx
            rod((xx,y-.33,3.04),(xx,y-.33,5.73-abs(dx)),.12,gold)
            gem((xx,y-.33,5.81-abs(dx)),.208,pearl)
    for j in range(2):
        a=7.01+j*.37
        curve([(s*a*(1-(i/32)**2),3.09,1+8.74*i/32) for i in range(33)],.23,trim if j else lapis)
    for j in range(5):
        x=s*(5.91+j*.65)
        z=4.82+sin(j*1.66)*.91
        rod((x,1.07,10),(x,1.07,z),.028,edge)
        gem((x,1.07,z),.218,jade if j%2 else pearl)
for j in range(7):
    box((0,1-j*1.14,-6.5-.249*j),(31,1.18,.44),lapis,.07)
    box((0,.46-j*1.14,-6.27-.249*j),(30,.096,.08),trim)
    box((0,1-j*1.14,-6.257-.249*j),(6.3,1.16,.075),violet)
# Blue enamel cabinets with twin finials.
part('Cabinet1')
box((0,.23,0),(2.975,1.01,1.52),enamel,.14)
for s in D:
    box((s*1.314,-.51,0),(.305,.61,1.36),trim,.062)
    box((s*1.31,-.82,0),(.188,.05,.84),night)
    gem((s*1.31,-.884,0),.164,jade)
    for v in D:
        box((s*1.312,-.71,v*.61),(.31,.31,.213),gold,.051)
        ball((s*1.312,-.878,v*.61),.061,edge,5,3)
    box((0,-.56,s*.555),(2.55,.71,.258),enamel,.06)
    box((0,-.947,s*.455),(2.42,.067,.057),gold)
    box((0,-.9,s*.672),(2.8,.12,.069),trim)
    box((s*.393,-.89,0),(.05,.12,.9),brass)
    star(0,-.99,s*.64,.13,pearl)
export('cathedral')
runpy.run_path(str(base/'pack.py'))['pack'](root/'models')
