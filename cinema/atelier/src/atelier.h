// Mesh assets from sculpt.py. Load once before the frame workers are started.
struct Facet { V a,b,c;unsigned mat; };
static_assert(sizeof(Facet)==40);
vector<Facet> readMesh(const char* path) {
 FILE* f=fopen(path,"rb");if(!f){perror(path);exit(4);}
 fseek(f,0,SEEK_END);int n=ftell(f)/40;rewind(f);
 vector<Facet> q(n); if(fread(q.data(),40,n,f)!=unsigned(n))exit(5);
 fclose(f);return q;
}
auto dunes=readMesh("build/dunes.mesh"),turned=readMesh("build/pawn.mesh");
constexpr Col sand=1<<26, carved=1<<27;
