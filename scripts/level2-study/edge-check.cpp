// Offline check for the end sweep. Parameterize the exact elliptical
// shoulder and sample the corner arc at that height in local coordinates.
#define STUDY_LIBRARY
#include "../rack-study/trace.cpp"

int main() {
  aspect=1.31656; thickness=.74114; corner=.112;
  const double width=36.1786;
  int checks=0;
  for (double side : {.06,.075}) for (double end : {.075,.105,.111999,.112,.112001,.12,.14}) {
    fillet=side;
    drop=side==.06 ? .066 : .09;
    for (double yaw : {0.,90.,180.,270.}) {
      auto t=makeTile(-1,false,100,220,width,yaw,0);
      t.endRad=end*width;
      t.endDepth=1.2*t.endRad;
      t.insetSections=true;
      for (double below : {0.,1e-14,1e-12,.01,.05,.08,.1,.13,.18}) {
        const double ax=asin(max(0.,1-below/drop)), ay=asin(max(0.,1-below/(1.2*end)));
        const double X=side*(1-cos(ax)), Y=end*(1-cos(ay)), radius=corner-X;
        for (int i=0;i<=12;i++) {
          const double x=cos(i*pi/24), y=sin(i*pi/24);
          const V p=V{.5-corner+radius*x, aspect/2-Y-radius*(1-y), thickness/2-below}*width;
          const V n=below==0 ? up : V{x,y,(1-y)*side*tan(ax)/drop+y*tan(ay)/1.2}.unit();
          const V tangent{-y,x,0};
          auto check=[&](V dir,double offset,bool expected) {
            dir=dir.unit();
            V start=p+n*(offset*width)-dir*(52*width);
            Hit hit{53*width};
            bool found=t.hit({t.center+t.world(start),t.world(dir)},hit,0);
            if (found!=expected) throw runtime_error("Unexpected corner intersection");
            if (found && offset==0 && !((p-hit.local).len()<1e-5*width &&
                 (t.world(n)-hit.normal).len()<1e-4))
              throw runtime_error("Incorrect shoulder position or normal");
            ++checks;
          };
          check(-n,0,true);
          if (n.z>.01) check(-up,0,true);
          if (below>1e-8) {
            check(tangent,1e-5,false);
            check(tangent,-1e-5,true);
          }
        }
      }
    }
  }
  printf("%d end and corner checks passed\n",checks);
}
