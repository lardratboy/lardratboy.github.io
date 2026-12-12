"""The Worldseed's greenwood coffer. Called by sculpt.py with Z up."""
wood='155650'; jade='*15d4ac'; bark='193439'; bronze='+ad5c22'
part('Island')
# Fractured, suspended basalt plinth with a double brass rim.
lathe((0,0,0),[(-1.5,.18),(-.85,1.58),(-.52,2.33),(-.17,2.52),(-.045,2.43)],'#463250',10)
lathe((0,0,0),[(-.25,2.53),(-.146,2.57),(-.12,2.55)],gold,10)
lathe((0,0,0),[(-.09,2.44),(.025,2.37)],'#594761',10)
for j in range(10):
    a=j*tau/10
    r=2.01
    lathe((r*cos(a),r*sin(a),-.45),[(-rnd(.34,.94),.04),(0,.45),(.27,.35)],pick(['#51355c','#372842','#302a46']),5)
    gem((1.62*cos(a),1.62*sin(a),-.99),.282,jade)
for d in D:
    for j in range(7):
        x=d*rnd(1.82,2.27);y=rnd(-.69,.8)
        lathe((x,y,0),[(0,.129),(.32,.175),(rnd(.49,1.15),.008)],pick([jade,'*68de91','*079b96']),5,rot=(0,.34*d,0))
    for i in range(10):
        ball((d*rnd(1.64,1.99),rnd(-1.19,-.96),.06),(.19,.18,.136),pick(['52a235','408347','7fbb49']))
part('Case')
box((0,0,.718),(3.7,2.06,1.26),bark,.11)
for z in [.16,1.32]:box((0,0,z),(3.87,2.19,.173),gold,.052)
for d in D:
    for i in range(3):
        box((0,d*1.052,.421+i*.305),(3.66,.115,.284),wood,.038)
    for x in [-1.68,-1.04,1.04,1.68]:
        box((x,d*1.08,.75),(.205,.156,1.123),gold,.045)
        for z in [.39,1.108]:ball((x,d*1.165,z),.076,edge)
    for i in range(4):
        x=(.35+.178*i)*d
        ball((x,-1.14,.56+.08*i),(.094,.046,.209),jade,6,4,(0,.675*d,0))
    box((1.86*d,0,.75),(.15,1.87,.716),wood,.067)
    ring((1.96*d,-.08,.71),.247,.056,gold,True)
box((0,0,1.41),(3.56,1.95,.103),'142c3d')
for i in range(4):
    ring((0,0,1.478),.52+i*.123,.035,mint if i%2 else gold)
for d in D:
    for j in range(3):
        ring((d*1.279,0,1.487),.174+.092*j,.035,edge if j%2 else jade,False,6)
    for j in range(8):
        ball((d*rnd(1.11,1.59),rnd(-.74,.74),1.468),.087,mint,6,4)
for r,y,c in [(.5,-1.182,bronze),(.41,-1.235,edge),(.315,-1.267,bark)]:
    ball((0,y,.77),(r,.126,r),c,8,4)
gem((0,-1.431,.772),.302,mint)
part('Canopy')
box((0,0,1.56),(3.85,2.174,.167),edge)
# Sapphire enamel and constellations on the underside face the player
# when the lid is raised.
box((0,0,1.451),(3.62,2.01,.085),'14102d')
for d in D:
    for line in [.941,.87]:
        box((0,d*line,1.398),(3.39,.034,.035),brass)
    for line in [1.7,1.62]:
        box((d*line,0,1.398),(.031,1.87,.04),edge)
    for v in D:
        x=d*1.537;y=v*.737
        for i in range(4):
            a=i*pi/2
            rod((x,y,1.373),(x+.184*cos(a),y+.184*sin(a),1.373),.048,mint,.002,4)
        curve([(x-d*.283,y,1.383),(x-d*.17,y-v*.172,1.383),(x,y-v*.272,1.383)],.025,edge)
for k in range(3):ring((0,0,1.378),.68+k*.107,.022,brass if k%2 else jade,False,32)
for i in range(45):ball((rnd(-1.44,1.44),rnd(-.8,.8),1.361),rnd(.009,.025),pick([light,mint,jade]),5,3)
for j in range(12):
    a=(j+.5)*pi/12
    box((0,-.987*cos(a),1.605+.987*sin(a)),(3.61,.164,.286),wood if j%2 else '206960',.027,(-a,0,0))
for x in [-1.688,-1.045,0,1.045,1.688]:
    curve([(x,-1.076*cos(i*pi/16),1.609+1.076*sin(i*pi/16)) for i in range(17)],.118,gold,8)
    for j in range(6):
        a=(j+.5)*pi/6
        ball((x,-1.173*cos(a),1.609+1.173*sin(a)),.072,edge,6,4)
for d in D:
    rod((1.725*d,0,1.615),(1.836*d,0,1.615),.988,wood,n=16)
    for i in range(4):
        a=.36+i*.297
        ball((d*(.374+.113*i),-1.078*cos(a),1.57+1.078*sin(a)),(.132,.073,.217),jade,6,4,(-a,.42*d,0))
