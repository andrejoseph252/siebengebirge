import pyarrow.fs as fs,pyarrow.parquet as pq,pyarrow.compute as pc,pyarrow as pa,os,sys,json
from concurrent.futures import ThreadPoolExecutor
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
R='overturemaps-us-west-2/release/2026-12-16.0/';W,E,S,N=7.10,7.32,50.57,50.74
def one(f):
    p=pq.ParquetFile(s.open_input_file(f));m=p.metadata;out=[]
    names=[m.schema.column(i).path for i in range(m.num_columns)];ix={k:names.index('bbox.'+k) for k in('xmin','xmax','ymin','ymax')}
    for r in range(m.num_row_groups):
        g=m.row_group(r);st={k:g.column(i).statistics for k,i in ix.items()}
        if st['xmin'].min>E or st['xmax'].max<W or st['ymin'].min>N or st['ymax'].max<S: continue
        c=[x for x in ('subclass','road_surface','bbox','geometry','subtype','class','height','num_floors','roof_shape','names') if x in p.schema_arrow.names]
        t=p.read_row_group(r,columns=c);b=t['bbox'].combine_chunks()
        k=pc.and_(pc.and_(pc.less(b.field('xmin'),E),pc.greater(b.field('xmax'),W)),pc.and_(pc.less(b.field('ymin'),N),pc.greater(b.field('ymax'),S)));t=t.filter(k)
        if len(t): out.append(t)
    return out
for th in sys.argv[1:]:
    fl=[f.path for f in s.get_file_info(fs.FileSelector(R+th+'/')) if f.path.endswith('parquet')]
    with ThreadPoolExecutor(32) as x: o=sum(x.map(one,fl),[])
    t=pa.concat_tables(o,promote_options='default');pq.write_table(t,th.split('=')[-1]+'.parquet');print(th,len(fl),len(t))
