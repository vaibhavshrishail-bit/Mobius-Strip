// Test the actual renderer's geometry and camera, independent of the encoder.
#include <cassert>
#define CHECK_GEOMETRY
#include "src/journey.cpp"


static float lengthOf(V v) { return sqrtf(v.dot(v)); }
static void checkVector(V a,V b,float eps=.0001f) {
  assert(lengthOf(a-b)<eps);
}

int main() {
  const float lap=Stage::L;
  for(int i=0;i<=1024;i++){
    float s=lap*i/1024;
    auto a=Stage::basis(s), b=Stage::basis(s+lap), c=Stage::basis(s+2*lap);
    checkVector(a.origin,b.origin);
    checkVector(a.along,b.along);
    checkVector(a.n,b.n*(-1));
    checkVector(a.b,b.b*(-1));
    checkVector(a.n,c.n);
    checkVector(a.b,c.b);
    checkVector(Stage::ribbon(s,.12f,Stage::road(s)),
                Stage::ribbon(s+2*lap,.12f,Stage::road(s+2*lap)));
    // Both opposing edge traces meet exactly along the middle of the rim.
    checkVector(Stage::ribbon(s,-Stage::skin,4.74f),
                Stage::ribbon(s+lap,-Stage::skin,-4.74f));
  }
  assert(fabsf(Stage::progress(40)-Stage::progress(0)-2*lap)<1e-5f);
  assert(fabsf(Stage::progress(19)-lap)<1e-5f);
  assert(fabsf(Stage::progress(37)-2*lap)<1e-5f);
  Stage scene(320,180,1);
  V startEye,startUp,startDir;
  float last=-1, maxRoll=0;
  V prevUp;
  for(int i=0;i<=2400;i++){
    scene.t=i/60.f;
    scene.center=Stage::progress(scene.t);
    assert(scene.center>last);
    last=scene.center;
    scene.camera();
    if(i==0){
      startEye=scene.eye;startUp=scene.up;startDir=scene.dir;
    } else {
      maxRoll=max(maxRoll,lengthOf(scene.up-prevUp));
    }
    prevUp=scene.up;
    checkVector(scene.right.cross(scene.dir),scene.up);
  }
  checkVector(scene.eye,startEye);
  checkVector(scene.dir,startDir);
  checkVector(scene.up,startUp);
  assert(maxRoll<.08f);
  printf("OK: one half-twist per lap, full camera and track closure, continuous travel. Max up-vector change %.4f\n",maxRoll);
}
