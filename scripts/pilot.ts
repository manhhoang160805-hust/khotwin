import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BASE } from '../src/core/model'
import { PILOT, runPilot, pilotCsv, type SourceFile } from '../src/core/pilot'
import { pilotSamples } from '../src/core/pilotSamples'

async function inputFiles(dir:string):Promise<SourceFile[]> {
  const entries=await readdir(dir,{withFileTypes:true})
  const files:SourceFile[]=[]
  for(const entry of entries) {
    if(!entry.name.toLowerCase().endsWith('.csv'))continue
    if(!entry.isFile())throw Error('Mỗi tệp CSV phải là tệp trực tiếp trong cùng một thư mục.')
    const path=join(dir,entry.name)
    const {size}=await stat(path)
    files.push({name:entry.name,size,text:()=>readFile(path,'utf8')})
  }
  return files
}
async function main() {
  const args=process.argv.slice(2)
  const out=fileURLToPath(new URL('../output/pilot/',import.meta.url))
  const writeSamples=args.length===1&&args[0]==='--sample'
  if(args.length>1||args[0]?.startsWith('-')&&!writeSamples)throw Error('Dùng pnpm run pilot "đường-dẫn-thư-mục" hoặc pnpm run pilot:sample.')
  const dir=writeSamples||!args[0]?join(out,'mau'):resolve(args[0])
  if(writeSamples) {
    await mkdir(dir,{recursive:true})
    for(const file of pilotSamples())await writeFile(join(dir,file.name),await file.text(),'utf8')
  }
  // User-provided folders are read-only. Generated examples and their report stay in output/pilot.
  const report=await runPilot(await inputFiles(dir))
  console.log(report.origin==='sample'?'DỮ LIỆU GIẢ LẬP · Kiểm thử chức năng':'DỮ LIỆU BÊN NGOÀI · Nguồn do bên cung cấp khai báo')
  if(report.status==='blocked')console.log('Đối soát %d/20 ca. Chưa tính kết quả chung.',report.valid)
  else {
    console.log('Đối soát %d/20 ca. Có %d/10 ca kiểm tra đạt cả hai ngưỡng.',report.valid,report.passed)
    console.log('Ca thường %d/%d. Cao điểm %d/%d.',report.normal.passed,report.normal.total,report.peak.passed,report.peak.total)
  }
  for(const row of report.rows){
    if(row.errors.length)console.log(row.id,row.errors.join(' '))
    else if(report.status!=='blocked'&&row.split==='test')console.log(row.id,row.score!.pass?'Đạt':'Lệch',
      row.score!.deltaPp.toFixed(3)+' điểm %',row.score!.deltaSeconds+' giây chờ gói P95')
  }
  if(writeSamples) {
    await writeFile(join(out,'ket-qua.csv'),pilotCsv(report),'utf8')
    await writeFile(join(out,'bien-ban.json'),JSON.stringify({model:BASE,limits:PILOT,...report},null,2)+'\n','utf8')
  }
  if(report.status==='blocked'){console.error('Dừng đánh giá do lỗi dữ liệu.');process.exitCode=2}
  else if(report.status==='fail'){console.log('Chưa đạt điều kiện kiểm tra mô hình.');if(!writeSamples&&args.length)process.exitCode=1}
  else console.log('Đạt ngưỡng số liệu đề xuất. Cần thẩm định nguồn và điều kiện vận hành.')
}
main().catch((error:unknown)=>{console.error(error instanceof Error?error.message:error);process.exitCode=2})
