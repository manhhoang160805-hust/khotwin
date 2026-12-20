"""Rebuild the Vietnamese KhoTwin report with Python 3.10+, ReportLab and Pillow."""
import csv
import json
import os
from collections import defaultdict
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'
DIR=OUT/'experiments'
PDF=OUT/'pdf'/'KhoTwin.pdf'
PDF.parent.mkdir(exist_ok=True)
def read_json(name):
    return json.loads((DIR/(name+'.json')).read_text(encoding='utf-8-sig'))
def rows(name):
    with (DIR/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))
def num(value,digits=0):
    rounded=Decimal(str(value)).quantize(Decimal('1').scaleb(-digits),rounding=ROUND_HALF_UP)
    return f'{rounded:,.{digits}f}'.translate(str.maketrans('.,',',.'))
def minute(value):
    return num(float(value)/60,1)
def stamp(sec):
    return f'{int(sec)//3600+6:02}:{int(sec)%3600//60:02}:{int(sec)%60:02}'
def seconds(t):
    h,m,s=map(int,t.split(':'))
    return (h-6)*3600+m*60+s

M=read_json('ca-goc')['metrics']
audit=read_json('kiem-chung')
bench=read_json('thoi-gian')
runs=rows('thuc-nghiem')
scenarios={r['plan']:r for r in rows('so-sanh')}
staff=rows('phan-bo-13-nguoi')
agg={(int(r['load_pct']),r['plan']):r for r in rows('tong-hop')}
a,b=scenarios['base'],scenarios['balanced']
assert audit['verified'] and len(runs)==900 and len(staff)==24
assert int(a['late'])==121 and int(b['late'])==0 and int(b['p95_lead_shipped_s'])==3524
assert len(rows('do-nhay-san-pham'))==240
assert sum(int(r['pareto']) for r in staff)==2
trial_audit=read_json('giua-ca-kiem-chung')
assert trial_audit['verified'] and trial_audit['originalEvents']==6786 and trial_audit['pairedCases']==540
trial_sample=rows('giua-ca-mau')
trial_agg={(int(r['load_pct']),r['plan']):r for r in rows('giua-ca-tong-hop')}
assert len(trial_sample)==96 and len(trial_agg)==18
assert len(bench['tests'])==5

def traces(filename):
    d=defaultdict(dict)
    for e in rows(filename):
        d[e['ref']][e['event']]=e['time']
    return {id:v for id,v in d.items() if 'at' in v}
ta,tb=traces('nhat-ky-goc'),traces('nhat-ky-cap80')
source={
    'article':'https://tramsackysu.com/vibe-coding-digital-twin-3d-nha-kho-crateos/',
    'crate':'https://crateos.ai/twin/',
    'nist':'https://www.nist.gov/programs-projects/digital-twins-advanced-manufacturing',
    'cred':'https://www.nist.gov/publications/credibility-consideration-digital-twins-manufacturing',
    'epcis':'https://support.gs1.org/support/solutions/articles/43000755325-what-is-electronic-product-code-information-services-epcis-',
    'three':'https://threejs.org/docs/pages/OrbitControls.html',
    'mqtt':'https://mqtt.org/',
    'opc':'https://opcfoundation.org/about/opc-technologies/opc-ua/',
    'app':'http://127.0.0.1:4173/',
}
fonts=Path(os.environ.get('KHOTWIN_FONTS','C:/Windows/Fonts'))
for nick,name in [('R','segoeui'),('D','seguisb'),('B','segoeuib'),('M','consola')]:
    fm.registerFont(TTFont(nick,str(fonts/(name+'.ttf'))))
W,H=A4
X=42
U=W-2*X
navy='#102336'
ink='#152F43'
body='#233F52'
gray='#536D7E'
hair='#D9E3E6'
teal='#007D72'
aqua='#35D0BC'
foam='#E8F6F2'
blue='#2665AB'
ice='#EFF5F9'
amber='#D77519'
orange='#FFAE51'
sand='#FFF2DF'
rust='#A34B23'
paper='#FFFFFF'
quiet='#F5F8F9'
pages=21
c=Canvas(str(PDF),pagesize=A4,pageCompression=1,invariant=1)
c.setTitle('KhoTwin | Vì sao hết đơn vẫn trễ hạn?')
c.setAuthor('Dự án KhoTwin')
c.setSubject('Mô phỏng sự kiện rời rạc, phát lại kho 3D và phân bổ nhân lực trong ca')
c.setCreator('KhoTwin / scripts/report.py')
c.setKeywords('KhoTwin, kho vận, mô phỏng, digital twin, kiểm chứng, hàng chờ')
page_no=0
warnings=[]
bounds=[]
def color(v):
    return HexColor(v)
def rect(x,y,w,h,fill,edge=None,r=0):
    c.setFillColor(color(fill))
    if edge: c.setStrokeColor(color(edge));c.setLineWidth(.7)
    if r:
        c.roundRect(x,H-y-h,w,h,r,fill=1,stroke=int(bool(edge)))
    else:
        c.rect(x,H-y-h,w,h,fill=1,stroke=int(bool(edge)))
def line(x,y,x2,y2,stroke=hair,w=.7,dash=None):
    c.setStrokeColor(color(stroke));c.setLineWidth(w)
    if dash:c.setDash(dash)
    c.line(x,H-y,x2,H-y2)
    if dash:c.setDash()
def circle(x,y,r,fill,edge=None):
    c.setFillColor(color(fill))
    if edge:c.setStrokeColor(color(edge));c.setLineWidth(1)
    c.circle(x,H-y,r,stroke=int(bool(edge)),fill=1)
def polygon(points,fill):
    p=c.beginPath()
    for i,(x,y) in enumerate(points):
        if not i:p.moveTo(x,H-y)
        else:p.lineTo(x,H-y)
    p.close();c.setFillColor(color(fill));c.drawPath(p,stroke=0,fill=1)
def arrow(x,y,x2,y2,stroke=teal):
    import math
    theta=math.atan2(y2-y,x2-x)
    line(x,y,x2,y2,stroke,1.1)
    polygon([(x2,y2)]+[(x2-5*math.cos(theta+z),y2-5*math.sin(theta+z)) for z in (-.48,.48)],stroke)
def width(s,font='R',sz=10):
    return fm.stringWidth(str(s),font,sz)
def text(x,y,s,sz=10,font='R',fill=ink,align='l',limit=None):
    v=str(s)
    original=sz
    while limit and width(v,font,sz)>limit and sz>6.9:sz-=.1
    if original-sz>1.1 or (limit and width(v,font,sz)>limit+.1):
        warnings.append((page_no,'tight',v,round(sz,2)))
    w=width(v,font,sz)
    origin=x if align=='l' else x-w if align=='r' else x-w/2
    if origin<-1 or origin+w>W+1 or y<0 or y+sz>H:warnings.append((page_no,'page bound',v))
    c.setFont(font,sz);c.setFillColor(color(fill))
    c.drawString(origin,H-y-sz*.90,v)
    bounds.append((round(origin,1),round(y,1),round(origin+w,1),round(y+sz,1),v))
    return y+sz
def para(x,y,w,s,sz=10.45,lead=None,font='R',fill=body,end=None):
    lead=lead or sz*1.43
    for raw in s.split('\n'):
        for row in simpleSplit(raw,font,sz,w):
            text(x,y,row,sz,font,fill,limit=w+.3)
            y+=lead
    if end and y>end+1:warnings.append((page_no,'overflow',round(y-end,1),s[:75]))
    return y
def link(x,y,title,key,sz=9.5,align='l',fill=blue):
    w=width(title,'D',sz)
    left=x if align=='l' else x-w
    text(x,y,title,sz,'D',fill,align)
    line(left,y+sz+2,left+w,y+sz+2,fill,.5)
    if isinstance(key,int):
        c.linkRect('',f'p{key}',(left,H-y-sz-4,left+w,H-y+1),relative=0,thickness=0)
    else:c.linkURL(source[key],(left,H-y-sz-4,left+w,H-y+1),relative=0,thickness=0)
    return w
def sub(y,title,tag=None):
    text(X,y,title,13.5,'B',ink,limit=U-135 if tag else U)
    if tag:text(W-X,y+2,tag,8.4,'D',teal,'r',128)
def image(name,y,x=X,w=U):
    h=w*9/16
    c.drawImage(str(OUT/'screenshots'/(name+'.png')),x,H-y-h,width=w,height=h,mask='auto')
    return y+h
def logo(x,y,size):
    def pol(points,fill):
        polygon([(x+size*a,y+size*b) for a,b in points],fill)
    pol([(0,.24),(.49,0),(.98,.24),(.49,.48)],'#FFD089')
    pol([(0,.32),(.455,.552),(.455,1),(0,.76)],'#F49334')
    pol([(.53,.55),(.98,.32),(.98,.76),(.53,1)],'#FFC16C')
def begin(no,name):
    global page_no,bounds
    page_no=no
    bounds=[]
    c.bookmarkPage('p'+str(no))
    c.addOutlineEntry(name,'p'+str(no),level=0)
def page(no,part,title,intro):
    begin(no,title)
    rect(0,0,W,H,paper)
    logo(X,26,15)
    text(X+22,26,'KhoTwin',11.2,'B',ink)
    line(X+88,26,X+88,41,hair,1)
    text(X+101,28,part.upper(),8.3,'B',teal,limit=U-195)
    if no>2:link(W-X,27,'Mục lục',2,8.5,'r',gray)
    else:text(W-X,27,'HN-01  /  1.0',8.5,'M',gray,'r')
    line(X,54,W-X,54)
    text(X,69,title,22.8,'B',ink,limit=U)
    para(X,106,U,intro,11.1,15.7,fill=gray,end=154)
def foot(info):
    if max(v[3] for v in bounds)>788:warnings.append((page_no,'body below 788',max(v[3] for v in bounds)))
    line(X,796,W-X,796)
    text(X,806,info,8.0,'R',gray,limit=U-55)
    text(W-X,806,f'{page_no:02} / {pages}',8.8,'M',teal,'r')
    finish()
def finish():
    for i,(x,y,right,bottom,value) in enumerate(bounds):
        for left,top,r,bot,other in bounds[:i]:
            if min(r,right)-max(x,left)>1.2 and min(bot,bottom)-max(y,top)>1.4:
                warnings.append((page_no,'intersection',value[:48],other[:48]))
    c.showPage()
def note(y,title,description,kind='teal',h=69,sz=10.15):
    bg,accent=(sand,rust) if kind=='amber' else (ice,blue) if kind=='blue' else (foam,teal)
    rect(X,y,U,h,bg)
    rect(X,y,3.1,h,accent)
    text(X+14,y+9,title,10.7,'B',accent,limit=U-29)
    para(X+14,y+27,U-29,description,sz,sz*1.39,fill=body,end=y+h-5)
    return y+h
def block(y,title,value,x=X,w=U,sz=10.4,end=None):
    text(x,y,title,11.7,'B',ink,limit=w)
    return para(x,y+19,w,value,sz,sz*1.4,fill=body,end=end)
def metrics(y,items,height=67):
    size=U/len(items)
    rect(X,y,U,height,quiet)
    for i,(label,value,col) in enumerate(items):
        start=X+size*i
        if i:line(start,y+12,start,y+height-12,hair,.8)
        text(start+13,y+9,value,20,'B',col,limit=size-27)
        text(start+13,y+37,label,9,'D',gray,limit=size-24)
def table(y,columns,data,sizes,rowh=27,sz=9.6,head=8.7,align=None,high=(),highlight=None,headerh=25):
    actual=[w*U/sum(sizes) for w in sizes]
    align=align or 'l'+'r'*(len(columns)-1)
    def draw(cells,top,h,ishead=False,n=-1):
        x=X
        ishigh=n in high
        if ishead:rect(x,top,U,h,navy)
        elif ishigh:rect(x,top,U,h,highlight or foam)
        elif n%2==0:rect(x,top,U,h,quiet)
        for i,(s,w) in enumerate(zip(cells,actual)):
            align_i=align[i]
            at=x+7 if align_i=='l' else x+w-7 if align_i=='r' else x+w/2
            font='D' if ishead or i==0 or ishigh else 'R'
            fsz=head if ishead else sz
            tone=paper if ishead else teal if ishigh else body
            text(at,top+(h-fsz)/2-1,s,fsz,font,tone,align_i,limit=w-13)
            x+=w
        if not ishead:line(X,top+h,W-X,top+h,hair,.45)
    draw(columns,y,headerh,True)
    y+=headerh
    for n,r in enumerate(data):
        assert len(r)==len(columns)==len(sizes)==len(align)
        h=rowh if isinstance(rowh,(float,int)) else rowh[n]
        draw(r,y,h,n=n);y+=h
    return y
def label(x,y,txt,fill=teal):
    text(x,y,txt,8.5,'B',fill)
def flowbox(x,y,w,h,title,subtitle,accent=False):
    bg=navy if accent else ice
    rect(x,y,w,h,bg,None if accent else hair,4)
    text(x+w/2,y+8,title,10.25,'B',paper if accent else ink,'c',w-12)
    text(x+w/2,y+24,subtitle,8.9,'R','#C3D7E6' if accent else gray,'c',w-12)

# Cover
begin(1,'KhoTwin | Hồ sơ đồ án')
rect(0,0,W,H,navy)
logo(X,40,29)
text(X+40,40,'KhoTwin',21,'B',paper)
text(W-X,49,'HỒ SƠ ĐỒ ÁN   /   PHIÊN BẢN 1.0',9.2,'B','#C1D5E0','r')
line(X,87,W-X,87,'#315062')
text(X,114,'MÔ PHỎNG SỰ KIỆN RỜI RẠC    /    KHO HN-01',9.4,'B',aqua)
text(X,139,'Vì sao đã xuất hết đơn',32,'B',paper)
text(X,179,'mà vẫn trễ hạn?',32,'B',orange)
para(X,233,U,'Dựng lại một ca kho 3D, lần theo từng chuyến xe và thử cách chia 13 người giữa hai khâu lấy hàng và đóng gói.',12.6,18.5,fill='#D3E3EB')
rect(X-1,300-1,U+2,U*9/16+2,'#3B5160')
image('toan-canh',300)
text(X,601,'Giao diện KhoTwin lúc 10:38:00 trên dữ liệu giả lập. Ca ngày từ 06:00 đến 18:00.',9,'R','#B9D0DC')
for i,(v,caption) in enumerate([('1.723','đơn trong ca'),('121','đơn xuất trễ ở ca gốc'),('24','cách chia và xếp việc')]):
    start=X+i*U/3
    if i:line(start-12,656,start-12,707,'#355366')
    text(start,652,v,25,'B',aqua if i==2 else paper)
    text(start,688,caption,10.1,'D','#C5D8E2')
line(X,747,W-X,747,'#355366')
text(X,764,'Nguyên mẫu học tập  /  Chưa đồng bộ với kho thật',10.2,'D',paper)
link(W-X,764,'Mở mục lục  →',2,10,'r',orange)
text(X,787,'Phản biện của khách hàng và hội đồng trong tài liệu này đều là tình huống giả lập.',8.8,'R','#B6CFDA')
finish()

page(2,'Kết luận và mục lục','Quyết định nên thử trước tiên',
     'Từ đầu ca mẫu, ưu tiên thử 8 người lấy và 5 người gói với CAP80 nếu có bàn và người đủ kỹ năng. Nếu đến 10:38 mới đổi, ưu tiên hạn sớm nhất giúp tránh trễ nhiều hơn. Xem trang 19 và 20.')
metrics(155,[('tỷ lệ đúng hạn của A','92,64%',ink),('tỷ lệ đúng hạn của B','100%',teal),('P95 toàn trình của B','58,7 phút',teal)])
block(244,'Bằng chứng từ giờ chốt xe',
    'Kho đã xuất hết 1.723 đơn nhưng có 121 đơn Express trễ. Khi chuyến cuối còn kịp hạn của từng đơn chốt nhận, 109 đơn vẫn chờ bàn gói. Xe đầy nhất chỉ nhận 59 trong 68 đơn cho phép. Tăng sức chở lên 88 không làm giảm trễ.',end=320)
block(328,'Điều kiện đi kèm',
    'Phương án B dùng CAP80 để các đơn có hạn xa không phải nhường chỗ quá lâu. Đỉnh chờ gói giảm từ 187 xuống 65 đơn. Tuy nhiên, P95 chờ lấy tăng từ 13,9 lên 24,2 phút. Kết quả đổi khi tải tăng, nên kiểm tra cả lượng việc còn mở.',end=413)
note(421,'Khuyến nghị cho khách hàng giả lập',
    'Cho thử ở chế độ đọc trên một khu. Chỉ cân nhắc đổi cách phân ca sau khi đối chiếu dữ liệu độc lập, xác nhận bàn trống, kỹ năng và lịch nghỉ. Chưa có căn cứ tính tiền tiết kiệm.',h=71)
sub(520,'Đường dẫn trong báo cáo','Bấm để chuyển trang')
toc=['Từ CrateOS đến đề bài','Kiến trúc và công nghệ','Đầu vào, sự kiện và đầu ra','Mô hình và kiểm tra tính tay',
     'Cách tính các chỉ số','Diễn biến hàng chờ','Hai hồ sơ đơn hàng','Mười phương án can thiệp',
     'Phân bổ 13 người','Kiểm tra khi lượng đơn tăng','Độ nhạy và sai số','Kiểm chứng phần mềm',
     'Khách hàng đánh giá','Sinh viên bảo vệ','Hội đồng chấm điểm','Lộ trình và tài liệu nguồn',
     'Điều chuyển từ 10:38','Phản ví dụ khi quá tải','Đối soát 20 ca giả lập']
for i,s in enumerate(toc):
    x=X+(i//10)*(U/2+9)
    y=552+(i%10)*23.4
    text(x,y,num(i+3).zfill(2),9.2,'M',teal)
    link(x+24,y-1,s,i+3,9.7,fill=body)
foot('Ca HN-01  /  Seed 20261219  /  Các kết quả vận hành đều từ dữ liệu mô phỏng.')

page(3,'01  /  Xác định vấn đề','Từ bản đồ kho đến câu hỏi vận hành',
    'Người trực ca có thể nhìn thấy một hàng dài trước khu gói. Để quyết định có nên chuyển người, họ cần biết đơn nào sắp lỡ xe và thử cách bố trí khác trên cùng nhu cầu.')
sub(154,'Điều học được từ bản tham chiếu')
para(X,181,U,'Bài của Trạm Sạc Kỹ Sư giới thiệu cách nối sự kiện từ bốn hệ thống với mặt bằng, thời gian, đợt lấy hàng và bản đồ nhiệt. Demo CrateOS cho phép theo dõi hoạt động kho. Các tương tác đó là gợi ý cho bài toán. Kiến trúc ở trang sau mô tả riêng KhoTwin.',end=247)
link(X,242,'Bài viết của Trạm Sạc Kỹ Sư','article')
link(X+157,242,'Mở demo CrateOS','crate')
sub(283,'Ba quyết định xác định phạm vi')
table(310,['Góc nhìn','Câu hỏi kiểm tra','Kết quả cần mở được'],[
    ['Trưởng ca','Chỗ nào đáng can thiệp?','Đỉnh, tổng thời gian chờ, mã đơn'],
    ['Điều phối xe','Đơn có lỡ giờ chốt nhận?','Chuyến cuối, trạng thái lúc chốt'],
    ['Người lập kế hoạch','Cùng 13 người, đổi gì?','Đúng hạn, P95, số còn mở, giờ công']
],[106,179,226],rowh=32,sz=9.8,align='lll')
block(460,'Đơn vị phân tích và biên hệ thống',
     'Một đơn lấy tại một ô, có thể gồm nhiều sản phẩm và đi trên một xe. Giờ xuất là lúc xe rời kho. Phần giao tới khách cần dữ liệu khác. Luồng xe nhập và pallet được theo dõi riêng. Mô hình giả định có sẵn hàng, chưa tính bổ sung tồn, hoàn trả và ghép nhiều vị trí lấy.',end=550)
block(565,'Mô hình đang ở mức nào?',
     'KhoTwin có thể dựng lịch từ đơn hàng và phát lại nhật ký đã chuẩn hóa. Cảnh 3D được dựng theo sự kiện. Chưa có kho vật lý gắn định danh, luồng đồng bộ, giám sát độ mới dữ liệu hoặc đối chiếu hiện trường. Tên phù hợp là nguyên mẫu hướng tới digital twin.',end=663)
note(673,'Điểm tựa cho cách đánh giá',
    'NIST gắn mô hình song sinh số với sự đồng bộ. The Spatial Age, trang in 23, cũng giúp phân biệt mô hình cập nhật theo đối tượng với một cảnh ít thay đổi.',kind='blue',h=69)
link(X,756,'NIST · Digital Twins for Advanced Manufacturing','nist',9.1)
foot('Đối chiếu The Spatial Age, ấn bản 2, trang in 23. Hồ sơ không suy đoán mã nguồn CrateOS.')
# P4

page(4,'02  /  Hệ thống','Hai đường dữ liệu, một đồng hồ ca',
     'Mô phỏng tạo ra lịch mới. Phát lại khôi phục giờ đã ghi trong tệp. Cả hai dùng cùng cấu trúc trạng thái để người xem có thể lần từ chỉ số đến đơn, nhân viên và xe.')
for side,(role,head,detail,operation,desc) in enumerate([
    ('MÔ PHỎNG','Danh sách đơn','Bộ sinh hoặc CSV đơn hàng','Lập lịch sự kiện','Lấy hàng, đóng gói và chốt xe'),
    ('PHÁT LẠI','Nhật ký CSV','OMS · WMS · YMS · TMS','Kiểm tra và ghép chuỗi mốc','Mã đối tượng, thời gian và tài nguyên')]):
    span=(U-18)/2
    x=X+side*(span+18)
    label(x,155,role)
    flowbox(x,176,span,45,head,detail)
    arrow(x+span/2,222,x+span/2,246)
    flowbox(x,247,span,45,operation,desc)
    arrow(x+span/2,293,x+span/2,317)
flowbox(X,319,U,46,'Trạng thái ca và chỉ mục thời gian','Đơn hàng · xe · mốc sự kiện · danh sách việc theo người và bàn',True)
for i,(t,d) in enumerate([('Cảnh 3D và truy vết','Three.js và nội suy'),('KPI và xuất tệp','React, SVG, CSV, PNG'),('Đánh giá phương án','So sánh A/B, đo sai số')]):
    w=(U-30)/3
    left=X+i*(w+15)
    arrow(left+w/2,366,left+w/2,383)
    flowbox(left,385,w,45,t,d)
sub(457,'Vì sao ứng dụng chạy ngay trong trình duyệt?')
block(484,'TypeScript và mô phỏng sự kiện',
    'Các hàm thuần tách khỏi giao diện, có thể chạy lại bằng Node.js. Một ca giới hạn 5.000 đơn và 50.000 sự kiện nhập. Người dùng có thể tua ngược mà không tính lại toàn bộ lịch.',end=557)
block(560,'React, Three.js và WebGL',
    'Một đồng hồ cung cấp giây quan sát cho KPI và thời gian liên tục để vẽ chuyển động. Mô hình dùng hình học lặp, chọn đối tượng bằng tia và máy quay trực giao. Có sơ đồ 2D dự phòng khi thiếu WebGL.',end=643)
block(646,'Vite, Papa Parse và Node.js',
    'Vite tạo bản tĩnh và tệp HTML độc lập. Papa Parse đọc CSV ngay trong phiên. Máy chủ cục bộ chỉ phát tệp tĩnh. Chưa lưu dữ liệu nhiều ca hay cung cấp phân quyền nhiều người dùng.',end=728)
link(X,749,'Tài liệu Three.js · OrbitControls','three',9.1)
foot('Đọc mã tại src/core, src/scene, src/ui và src/main.tsx. Không có lệnh điều khiển thiết bị.')

page(5,'03  /  Dữ liệu','Đầu vào nào tạo ra kết quả nào?',
     'Hợp đồng CSV biến dữ liệu từ nhiều hệ thống thành một chuỗi có thể kiểm tra. Các nguồn OMS, WMS, YMS và TMS trong bộ mẫu là nhãn nguồn mô phỏng.')
sub(158,'Danh sách đơn hàng','7 cột')
rect(X,186,U,53,navy,None,4)
text(X+12,196,'order_id,release,service,qty,slot,due,wave',10.25,'M',aqua)
text(X+12,215,'DH-00865,11:03:10,Express,7,A04-03,12:03:10,W-09',10.25,'M',paper)
para(X,253,U,'Mã duy nhất, lúc phát hành, dịch vụ, số sản phẩm, vị trí, hạn xuất và đợt. Ô hợp lệ từ A01-01 đến A08-08. Hạn có thể sau 18:00 nhưng phải trong cùng ngày. Tệp không chứa ngày nên mỗi lần chỉ dùng một ca.',end=313)
sub(321,'Nhật ký chuẩn hóa','10 cột')
rect(X,349,U,53,navy,None,4)
text(X+12,359,'event_id,time,source,event,ref,resource,location,units,service,due',9.65,'M',aqua)
text(X+12,378,'DH-00865.scan,11:10:03,WMS,scan,DH-00865,NV-04,A04-03,7,,',9.65,'M',paper)
table(418,['Nguồn','Đối tượng','Các mốc cần ghép'],[
    ['OMS','Đơn và hạn cam kết','at'],
    ['WMS','Lấy và đóng gói','start · scan · picked · induct · packing · packed · ready'],
    ['WMS','Pallet nhận','receipt'],
    ['YMS','Xe và cửa','gate · dock · leave'],
    ['TMS','Đơn theo xe xuất','shipped, cùng giờ với leave của xe đã gán']
],[63,139,309],rowh=25,sz=9.6,align='lll')
block(592,'Quy tắc để được phát lại',
     'event_id ghép từ mã đối tượng và loại mốc. Dòng lặp giống hệt chỉ tính một lần. Hệ thống từ chối mã xung đột, mốc trước bị thiếu, thời gian đảo chiều, nguồn sai hoặc một người, bàn, cửa bị xếp trùng. Đơn chưa xong được giữ ở mốc cuối có thật.',end=679)
block(685,'Đầu ra có thể đối soát',
    'Ứng dụng xuất lại đơn, nhật ký, hành trình, KPI và ảnh. Màn hình phân tích xuất danh sách trễ. Màn hình kịch bản xuất bảng so sánh, thử tải, phân bổ hoặc sai số đối chiếu.',end=751)
link(X,761,'GS1 EPCIS · Tham khảo cách mô tả sự kiện','epcis',9.1)
foot('Đây là hợp đồng CSV riêng của KhoTwin. Chi tiết cột và quy tắc nằm trong docs/KY-THUAT.md.')

page(6,'04  /  Mô hình toán','Một đơn đi qua hệ thống ra sao?',
    'Mỗi nhân viên nhận một việc tại một thời điểm. Một bàn chỉ gói một đơn. Việc đang thực hiện không bị ngắt. Đệm chờ ở các khâu được giả định không giới hạn.')
sub(152,'Từ hình học tới thời gian phục vụ')
# Small coordinate diagram with the same rack/cross-aisle convention as the implementation.
rx,ry=X,181
rect(rx,ry,175,162,ice,None,4)
for j in range(6):
    for k in range(3):
        rect(rx+11+j*27,ry+15+k*27,16,22,'#C4D6E0',None,1.5)
for start,end in [((rx+28,ry+135),(rx+28,ry+106)),((rx+28,ry+106),(rx+113,ry+106)),((rx+113,ry+106),(rx+113,ry+39))]:
    arrow(*start,*end,teal)
circle(rx+28,ry+135,4,teal);circle(rx+113,ry+39,4,amber)
text(rx+39,ry+129,'Điểm trả hàng',8.5,'D',gray)
text(rx+121,ry+33,'Ô lấy',8.6,'B',ink)
text(rx+50,ry+91,'Lối ngang',8.3,'D',teal)
x=X+193
para(x,ry,U-193,'Quãng đường một lượt là tổng khoảng cách theo trục X và Z, đơn vị mét. Tốc độ đi giả định 1,2 m/s. Mỗi chân hành trình làm tròn lên theo giây.',10.45,14.8,end=248)
para(x,254,U-193,'Thời gian thao tác biến thiên theo số sản phẩm và ô kệ. Mỗi sản phẩm thêm 6 giây lấy và 8 giây gói. Băng chuyền đến khu gói có tốc độ giả định 0,85 m/s. Thời gian phân loại phụ thuộc vị trí bàn.',10.45,14.8,end=343)
sub(371,'Phép tính tay để kiểm tra mã','1 đơn · A01-01')
para(X,396,U,'Đơn có 1 sản phẩm, phát hành 06:00:00. Người đầu tiên và bàn đầu tiên rảnh. Quãng đường một chiều là 24,55 m. Thời gian đi là 21 giây sau làm tròn.',end=444)
table(449,['Mốc','Cách tính từ đầu ca','Giây'],[
    ['Phát hành và nhận việc','Cùng thời điểm vì nhân viên rảnh','0'],
    ['Quét tại kệ','21 giây đi + 38 giây thao tác','59'],
    ['Trả kiện','59 + 21 giây về + 8 giây trả','88'],
    ['Đến bàn và bắt đầu gói','88 + 65 giây trên băng chuyền','153'],
    ['Gói xong','153 + 38 + 8 × 1','199'],
    ['Sẵn sàng lên xe','199 + 40 giây phân loại','239'],
    ['Xe rời kho','Kịp mốc chốt 06:18 của chuyến 06:20','1.200']
],[164,274,73],rowh=24.6,sz=9.55,align='llr',high=(6,))
note(671,'Điều kiện làm thay đổi bài toán',
    'Nếu bộ đệm đầy khiến bàn không thể trả kiện, khâu sau sẽ chặn khâu trước. Khi đó cần lịch sự kiện chung mô tả cả lúc chặn và lúc giải phóng tài nguyên. Kết quả hiện tại chưa bao quát tình huống đó.',kind='amber',h=88)
foot('Công thức đầy đủ trong docs/KY-THUAT.md. Phép tính tay được kiểm tự động tại test/engine.test.ts.')
# P7

page(7,'05  /  Đo lường','Tính đúng mẫu số trước khi so sánh',
    'Ca gốc đóng gói và xuất 8.509 sản phẩm thuộc 1.723 đơn. Có 79 đơn đến hạn sau 18 giờ. Vì thế chỉ có 1.644 đơn tham gia phép tính đúng hạn cuối ca.')
sub(155,'Tỷ lệ xuất đúng hạn theo dịch vụ')
grades=M['services']
table(183,['Dịch vụ','Phát hành','Đến hạn','Đúng hạn','Đơn trễ','Tỷ lệ'],[
    [g['service'],num(g['count']),num(g['due']),num(g['met']),num(g['late']),num(g['rate'],2)+'%']
    for g in grades]+[['Toàn ca','1.723','1.644','1.523','121','92,64%']],
    [106,81,79,89,67,89],rowh=30,sz=10.2,high=(3,))
note(352,'121 đơn trễ đều là Express',
    'Chỉ 312/433 đơn Express đúng hạn. Tỷ lệ chung 92,64% che khuất mức 72,06% của nhóm có cam kết ngắn nhất. Vì vậy cần phân tách dịch vụ trước khi chọn chính sách.',kind='amber',h=71)
for i,(t,d) in enumerate([
    ('Đúng hạn tại thời điểm t','Lấy số đơn đã xuất trước hoặc đúng hạn trong nhóm đã đến hạn, chia cho toàn bộ nhóm đó. Đơn đến hạn chưa xuất bị tính trễ. Khi chưa có đơn đến hạn, tỷ lệ để trống.'),
    ('Chờ ở từng khâu','Chờ lấy tính từ khi phát hành đến khi nhận việc. Chờ gói từ khi đến khu gói đến khi có bàn. Chờ xe từ khi sẵn sàng đến lúc xe rời. Đơn đang đợi chỉ cộng đến giây quan sát.'),
    ('Phân vị P95','Sắp xếp tăng dần, lấy phần tử thứ làm tròn lên của 0,95 × n. P95 chờ tính cả đơn chờ 0 giây. P95 toàn trình lấy thời gian từ phát hành đến xuất của đơn đã xuất. Cần đọc kèm số đơn còn mở.'),
    ('Năng suất UPH','Cộng sản phẩm đóng gói trong 60 phút vừa qua. Nếu ca chưa đủ một giờ, chia cho số giờ đã trôi. Tỷ trọng di chuyển dùng thời gian bận của người lấy hàng làm mẫu số.')]):
    block(448+83*i,t,d,sz=10.2,end=448+83*i+80)
foot('Nguồn tính toán  /  output/experiments/ca-goc.json và src/core/metrics.ts.')

page(8,'06  /  Chẩn đoán','187 đơn chờ bàn lúc 11:14:06',
     'Đường màu cam thể hiện số đơn đã đến khu gói nhưng chưa được bàn nhận. Đỉnh được xác định bằng các mốc sự kiện chính xác tới giây. Không lấy đỉnh từ các cột lấy mẫu trên thanh phát lại.')
def queue_plot(y):
    x=X+28;w=U-35;h=118
    for t in range(0,201,50):
        ay=y+h-h*t/200
        line(x,ay,x+w,ay,hair,.5)
        text(x-7,ay-4,t,8,'M',gray,'r')
    for hr in range(0,13,2):
        text(x+w*hr/12,y+h+7,f'{6+hr:02}:00',8.1,'M',gray,'c')
    cols=[('Chờ lấy','at','start',blue),('Chờ xe','ready','shipped',teal),('Chờ gói','induct','packing',amber)]
    for i,(name,k1,k2,col) in enumerate(cols):
        x0=X+4+i*80
        line(x0,y-17,x0+13,y-17,col,2.1)
        text(x0+18,y-22,name,8.8,'D',gray)
        changes=defaultdict(int)
        for o in ta.values():
            changes[seconds(o[k1])]+=1
            changes[seconds(o[k2])]-=1
        level=top=0
        p=c.beginPath();p.moveTo(x,H-y-h)
        for t,n in sorted(changes.items()):
            px=x+w*t/43200
            p.lineTo(px,H-y-h+level*h/200)
            level+=n
            p.lineTo(px,H-y-h+level*h/200)
            if level>top:
                top=level;tx=px;ty=y+h-h*top/200
        p.lineTo(x+w,H-y-h)
        c.setStrokeColor(color(col));c.setLineWidth(1.25 if i==2 else .78);c.drawPath(p,fill=0,stroke=1)
        if i==2:
            assert top==187
            circle(tx,ty,3.1,amber)
            line(tx+4,ty-1,tx+29,ty-10,amber,1)
            text(tx+34,ty-16,'187 đơn  /  11:14:06',9.3,'B',rust)
    text(W-X,y-22,'Đơn đang đợi',8.5,'D',gray,'r')
queue_plot(181)
q=M['queues']
table(335,['Khâu','Đỉnh','Giờ đạt đỉnh','Chờ TB','Chờ P95','Tỷ trọng chờ'],[
    [name,num(q[k]['peak']),stamp(q[k]['time']),minute(q[k]['avg'])+' phút',minute(q[k]['p95'])+' phút',
    num(100*q[k]['total']/sum(z['total'] for z in q.values()),1)+'%']
    for k,name in [('pick','Lấy hàng'),('pack','Đóng gói'),('ship','Xuất hàng')]],
    [92,54,93,86,86,100],rowh=23.5,sz=9.5,high=(1,))
image('dinh-cho',452)
para(X,749,U,'Tại đỉnh có 36 Express, 117 Standard và 34 Economy. Chưa đơn nào trong hàng này đến hạn. Cần đối chiếu từng chuyến thay vì coi mọi đơn đang chờ là đơn trễ.',9.4,13.1,fill=gray,end=786)
foot('Biểu đồ dựng từ nhat-ky-goc.csv. Tỷ trọng chờ là phần tổng số giây chờ của cả ba khâu.')

page(9,'07  /  Truy vết','Đơn nào lỡ chuyến và vì sao?',
     'Với từng đơn trễ, tìm chuyến cuối có giờ rời không muộn hơn hạn xuất. Xe ngừng nhận trước giờ rời 120 giây. Trạng thái ở giây chốt giúp chọn đúng khâu để điều tra.')
phases=audit['byCutoff']
metrics(154,[(k,num(phases[k])+' đơn',col) for k,col in [('Chờ đóng gói',rust),('Đang đóng gói',ink),('Đang phân loại',ink)]])
sub(244,'DH-00865 · Express · A04-03','Hạn 12:03:10')
para(X,269,U,'Đơn có 7 sản phẩm. Chuyến cuối còn kịp hạn rời lúc 12:00 và chốt lúc 11:58. Khi đó trong ca A, đơn vẫn đứng trong hàng chờ đóng gói.',end=317)
keys=[('at','Phát hành'),('start','Nhận việc lấy hàng'),('induct','Đến khu đóng gói'),
    ('packing','Bắt đầu đóng gói'),('ready','Sẵn sàng xuất'),('shipped','Xe rời kho')]
table(319,['Sự kiện','A · 9+4 FIFO','B · 8+5 CAP80'],[
    [n,ta['DH-00865'][k],tb['DH-00865'][k]] for k,n in keys]+[
    ['So với hạn','Trễ 36 phút 50 giây','Sớm 23 phút 10 giây']],
    [191,160,160],rowh=24.4,sz=9.8,high=(6,))
note(536,'Chỉ 9 giây làm lỡ thêm một chuyến',
    'Trong A, đơn sẵn sàng lúc 12:18:09, muộn 9 giây so với mốc chốt 12:18 của chuyến 12:20. Vì vậy phải chờ tới 12:40. Trong B, đơn sẵn sàng lúc 11:18:45 và kịp chuyến 11:40.',kind='amber',h=73)
sub(635,'DH-00838 · Chờ gói giảm nhưng giờ xuất giữ nguyên')
para(X,664,U,'Đơn Standard ở A03-07 chờ gói 45 phút 51 giây trong A và 12 phút 17 giây trong B. Cả hai vẫn rời kho trên XK-16 lúc 11:20. Phần chờ đã dịch sang khâu lấy và chờ xe. Vì vậy không thể quy đổi toàn bộ thời gian tiết kiệm tại một công đoạn thành lợi ích giao hàng.',end=745)
para(X,748,U,'Cách xem lại trong ứng dụng  /  Phân tích → bảng chốt xe → DH-00865. Dùng phím / để tìm một mã bất kỳ.',9.4,13.4,font='D',fill=teal,end=786)
foot('Nguồn  /  tre-han-goc.csv, nhat-ky-goc.csv và nhat-ky-cap80.csv. Hai ca dùng cùng danh sách đơn.')
# P10

page(10,'08  /  Thử nghiệm can thiệp','Thêm người ở đâu mới có tác dụng?',
    'Các lượt chạy dùng cùng giờ đến, số lượng, vị trí và hạn cam kết. Mỗi phép so sánh cần đọc kèm đầu người và quy tắc xếp hàng. Tất cả 10 phương án dưới đây đều xuất hết 1.723 đơn trong ca.')
sub(156,'Mười phương án trên ca mẫu','Thời gian theo phút')
ids=['base','picker','capacity','table','transfer','edd','capped','both','flexible','balanced']
names=['A · Ca gốc','Thêm 1 người lấy','Tăng lên 88 đơn/xe','Thêm 1 bàn có người','Chuyển 1 người','Chỉ đổi sang EDD','Chỉ đổi sang CAP80','Thêm bàn và EDD','Chuyển và EDD','B · Chuyển và CAP80']
def intervention(name,r):
    return [name,r['pickers']+' + '+r['tables'],r['policy'].upper(),num(r['late']),num(r['peak_pack']),
         minute(r['p95_pack_s']),minute(r['p95_lead_shipped_s'])]
table(184,['Cách thay đổi','Lấy + gói','Luật','Trễ','Đỉnh gói','P95 gói','P95 tổng'],
    [intervention(n,scenarios[k]) for n,k in zip(names,ids)],
    [139,67,64,40,66,64,71],rowh=25.1,sz=9.35,head=8.45,high=(9,))
para(X,471,U,'Đỉnh gói tính theo số đơn chờ. P95 gói là thời gian chờ bàn. P95 tổng đo từ lúc phát hành đến lúc xe rời kho. Xe có sức chở 68 đơn, ngoại trừ dòng ghi rõ tăng lên 88.',9.4,13,fill=gray,end=517)
block(520,'Phép thử loại trừ',
    'Tăng từ 68 lên 88 đơn/xe vẫn trễ 121 đơn. Thêm một người lấy hàng làm đỉnh chờ gói tăng từ 187 lên 192 và số trễ tăng lên 123. Nhóm đóng gói ban đầu bận 84,5% thời gian, trong khi nhóm lấy bận 52,7% theo mô hình.',sz=10.25,end=605)
block(614,'So sánh có kiểm soát chi phí nhân lực',
    'Mở thêm một bàn có người làm hoặc chuyển một người từ lấy sang gói đều đưa số trễ về 9 khi dùng FIFO. Phương án mở thêm người cần 168 giờ công danh nghĩa. Điều chuyển giữ 156 giờ nhưng đòi hỏi có bàn và kỹ năng phù hợp.',sz=10.25,end=707)
note(706,'Một đánh đổi cần nói rõ',
     'Chỉ đổi cách xếp hàng sang EDD đã hết đơn trễ, nhưng P95 toàn trình lên 116,0 phút. Chọn theo một chỉ số duy nhất có thể làm giảm chất lượng phục vụ ở phần còn lại.',kind='amber',h=71,sz=9.9)
foot('Nguồn  /  output/experiments/so-sanh.csv. Thứ tự cột nhân lực là người lấy và bàn gói có người.')

page(11,'09  /  Tối ưu có ràng buộc','13 người, 24 phương án, hai mục tiêu',
    'Có 8 cách chia 13 người khi dùng từ 1 đến 8 bàn. Với mỗi cách, thử FIFO, EDD và CAP80. Tất cả cùng giới hạn 68 đơn mỗi chuyến. Chỉ so sánh trong tập cấu hình đó.')
sub(153,'Ba quy tắc chọn việc đang chờ')
for i,(key,desc) in enumerate([
    ('FIFO','Lấy việc đến trước ở từng khâu. Hai việc cùng giờ được phân xử bằng mã đơn.'),
    ('EDD','Ưu tiên hạn xuất sớm nhất, rồi giờ đến khâu hiện tại, sau đó đến mã đơn.'),
    ('CAP80','Dùng mốc sớm hơn giữa hạn xuất và giờ phát hành cộng 80 phút. Cách tính trễ vẫn dùng hạn gốc. 80 phút gồm hạn Express mẫu và một chu kỳ xe.')]):
    t=184+i*45
    text(X,t,key,11.2,'B',teal)
    para(X+68,t,U-68,desc,10.25,14.4,end=t+43)
sub(331,'Hai lựa chọn không bị phương án nào lấn át','Ca gốc và hai lựa chọn')
table(359,['Chỉ số','A · 9+4 FIFO','8+5 FIFO','B · 8+5 CAP80'],[
    ['Đơn trễ','121','9','0'],['Đơn còn mở','0','0','0'],
    ['P95 chờ lấy','13,9 phút','21,4 phút','24,2 phút'],
    ['P95 chờ gói','55,5 phút','14,9 phút','16,4 phút'],
    ['P95 chờ xe','21,0 phút','23,8 phút','23,5 phút'],
    ['P95 toàn trình','79,5 phút','56,0 phút','58,7 phút'],
    ['Giờ công danh nghĩa','156','156','156']
],[163,115,104,129],rowh=23.4,sz=9.55,high=(5,))
block(570,'Nếu ưu tiên đúng hạn',
     'Xếp theo số đơn trễ, sau đó số đơn còn mở, cuối cùng P95 toàn trình. B đứng đầu. Cấu hình 7+6 CAP80 cũng hết trễ và chỉ chậm hơn 9 giây ở P95, một chênh lệch dễ thay đổi khi điều kiện thực tế khác đi.',sz=10.2,end=655)
block(660,'Nếu ưu tiên tốc độ',
     'Xếp theo số đơn còn mở, P95 toàn trình rồi mới tới số trễ. Cấu hình 8+5 FIFO đứng đầu. Hai cấu hình 8+5 này tạo biên Pareto, vì cải thiện một trong ba chỉ số phải đánh đổi ít nhất một chỉ số khác trong tập thử.',sz=10.2,end=747)
para(X,749,U,'Khi các chỉ số bằng nhau, ưu tiên chuyển ít người hơn, rồi xét FIFO, EDD, CAP80 và cuối cùng là số bàn.',9.2,12.8,fill=gray,end=788)
foot('Nguồn  /  phan-bo-13-nguoi.csv. Không suy ra tối ưu cho lịch thay đổi theo giờ hoặc các quy tắc khác.')

page(12,'10  /  Thử sức tải','Khi lượng đơn tăng, lựa chọn có đổi?',
    'Dùng 30 seed ngoài ca trình diễn. Mỗi seed tạo ba bộ nhu cầu. Ở mỗi mức tải, cả 10 phương án nhận cùng đơn và hạn. Tổng cộng có 900 lượt chạy ghép cặp.')
sub(155,'Tỷ lệ xuất đúng hạn trung bình mỗi ca','30 ca mỗi mức tải')
def load_plot(y):
    keys=['base','transfer','flexible','balanced']
    names=['A · 9+4 FIFO','8+5 FIFO','8+5 EDD','B · 8+5 CAP80']
    cols=[gray,blue,amber,teal]
    x=X+48
    for i,(name,col) in enumerate(zip(names,cols)):
        u=X+i*U/4
        rect(u,y,9,9,col)
        text(u+14,y-1,name,8.7,'D',body)
    for i,load in enumerate([100,120,150]):
        t=y+32+i*77
        text(X,t+22,str(load)+'%',10,'B',ink)
        for j,(key,clr) in enumerate(zip(keys,cols)):
            v=float(agg[(load,key)]['avg_sla_pct'])
            w=(U-112)*v/100
            rect(x,t+j*15,U-112,8,ice)
            rect(x,t+j*15,w,8,clr)
            text(W-X,t+j*15-1.5,num(v,2)+'%',8.9,'D',clr,'r')
    return y+255
load_plot(188)
para(X,447,U,'Tăng tải bằng cách thêm một bản sao tại mỗi 5 hoặc 2 đơn kể từ đơn đầu, giữ nguyên giờ, vị trí, dịch vụ và số sản phẩm. Lượng đơn tăng xấp xỉ 20% và 50%. Biểu đồ dùng cùng thang 0–100%.',9.4,13.4,fill=gray,end=494)
block(502,'Tải 120% làm lộ đánh đổi giữa đúng hạn và tốc độ',
     'Với 8+5, EDD đạt 100% đúng hạn, nhưng P95 toàn trình bình quân là 114,2 phút. CAP80 đạt 98,13% và P95 bình quân 81,6 phút. Nếu cam kết hạn là điều kiện cứng, cần xem lại lựa chọn B.',sz=10.3,end=586)
block(591,'Tải 150% vượt khả năng của các cách chia đang xét trong biểu đồ',
    '8+5 FIFO đạt 58,73%, cao hơn 57,56% của CAP80 và 57,30% của EDD. Với CAP80, trung bình còn 215,6 đơn mở. P95 của phần đã xuất sẽ bỏ qua nhiều đơn đang nằm trong hệ thống.',sz=10.3,end=676)
note(694,'Phân biệt số trên giao diện với kết quả ở đây',
    'Nút Kiểm tra sức tải dùng chính bộ đơn đang mở. Ở tải 150% của seed trình diễn, B đạt 53,51%. Biểu đồ phía trên là trung bình tỷ lệ của 30 bộ đơn khác. Hai con số trả lời hai câu hỏi khác nhau.',kind='blue',h=82,sz=9.95)
foot('Nguồn  /  thuc-nghiem.csv và tong-hop.csv. Seed từ 20261220 đến 20261249. Mỗi ca có trọng số bằng nhau.')
# P13

page(13,'11  /  Độ nhạy và sai số','Số đơn giữ nguyên, công việc tăng',
     'Thử thêm một sản phẩm cho mỗi đơn ở 30 bộ dữ liệu mới. Theo công thức mô hình, thời gian lấy tăng 6 giây và gói tăng 8 giây mỗi đơn. Bốn phương án chạy trước và sau thay đổi tạo 240 lượt.')
sub(152,'Tỷ lệ đúng hạn khi đổi số sản phẩm','30 cặp ca mỗi dòng')
table(180,['Phương án','Ban đầu','Thêm 1 SP','Trễ tăng TB','Ca trễ tăng','P95 mới'],[
    [name,num(r['originalSla'],2)+'%',num(r['extraSla'],2)+'%',num(r['deltaLate'],1)+' đơn',
     str(r['moreLate'])+'/30',num(r['extraP95LeadMin'],1)+' phút']
    for name,r in zip(['A · 9+4 FIFO','8+5 FIFO','8+5 EDD','B · 8+5 CAP80'],audit['sensitivity'])],
    [113,71,85,84,72,86],rowh=24.5,sz=9.35,head=8.4,high=(3,))
para(X,314,U,'SP là sản phẩm. Cột cuối là trung bình P95 toàn trình của các ca sau thay đổi. B phát sinh thêm trễ ở 6/30 ca. 8+5 EDD giữ đúng hạn tốt hơn, đổi lại P95 dài hơn gần 28 phút.',9.7,13.7,fill=gray,end=366)
sub(369,'Đối chiếu dự đoán với một nhật ký có độ lệch')
para(X,395,U,'Giao diện ghép từng đơn với từng mốc của mô hình A. Tệp thử cố ý dùng 7 người lấy, 3 bàn, 20 đơn/xe và EDD cho 48 đơn. Nhật ký vẫn giữ nguyên. Thử nghiệm này kiểm tra khả năng phát hiện sai lệch.',10.2,14.2,end=454)
# Reduced wide capture leaves space for the metrics alongside it.
image('doi-chieu',462,w=343)
for i,(v,k) in enumerate([('750 giây','MAE giờ xuất'),('−650 giây','Lệch trung bình'),('2.400 giây','Sai số lớn nhất')]):
    y=463+i*63
    text(X+360,y,v,17.8,'B',teal)
    text(X+360,y+24,k,9.45,'D',gray)
note(678,'Kiểm tra kết quả bằng mã DH-00014',
    'Mô hình A xếp xe rời lúc 06:20. Nhật ký mẫu ghi 07:00. Sai số có dấu bằng −2.400 giây. MAE lấy trung bình trị tuyệt đối. Mốc thiếu chỉ ở một phía phải báo riêng, không gán sai số bằng 0.',kind='blue',h=88)
foot('Nguồn  /  do-nhay-san-pham.csv, sai-so-mau.csv. Seed 20270001–20270030. Các tệp đều là dữ liệu mô phỏng.')

page(14,'12  /  Kiểm chứng','Làm sao biết các con số đáng tin?',
    'Cần tách hai việc. Trước hết, kiểm tra phần mềm tính đúng quy tắc đã đặt. Sau đó, kiểm tra các quy tắc có mô tả đúng kho thực hay không. Dự án mới có bằng chứng trực tiếp cho việc đầu.')
metrics(154,[('kiểm thử đã đạt','47 / 47',teal),('sự kiện đã đối soát','15.759',ink),('lượt chạy ba thí nghiệm','1.680',ink)])
block(241,'1. So lịch với một cách tính khác',
    'Bộ kiểm thử viết riêng mô hình tham chiếu quét từng giây. Trên các bộ đơn nhỏ, nó chọn việc bằng cách sắp toàn bộ hàng chờ. So sánh từng mốc, tài nguyên và chuyến xe với bộ lập lịch dùng heap cho cả ba quy tắc.',sz=10.15,end=325)
block(327,'2. Đọc ngược từ tệp đã xuất',
    'Chương trình audit đọc 1.723 mốc OMS, 12.097 WMS, 216 YMS và 1.723 TMS. Nó đếm số đơn chờ mỗi giây, kiểm tổng giây chờ, P95, số trễ, chốt xe, tải xe và trùng lịch. Kết quả khớp bản tổng hợp.',sz=10.15,end=410)
block(412,'3. Kiểm tra biên và tương tác',
    'Đơn sẵn sàng đúng lúc chốt được nhận, muộn 1 giây lỡ chuyến. Kiểm thử còn bao gồm ca mở, đầu vào bị lặp, thiếu sự kiện và tua ngược. Thử qua trình duyệt đã xác nhận nạp CSV, chọn đỉnh, đổi mục tiêu, xuất ảnh và truy vết.',sz=10.15,end=498)
sub(510,'Thời gian chạy mã tính toán tại máy kiểm thử')
labels=['Dựng ca và tính KPI','Truy vấn trạng thái tại t','Nhập nhật ký 15.759 mốc','Chấm 24 tổ hợp','Thử 6 lựa chọn lúc 10:38']
table(537,['Thao tác','Số lô đo','Lần/lô','Trung vị','P95'],[
    [n,r['n'],r['batch'],num(r['medianMs'],4 if r['batch']>1 else 1)+' ms',
     num(r['p95Ms'],4 if r['batch']>1 else 1)+' ms'] for r,n in zip(bench['tests'],labels)],
     [198,67,67,86,93],rowh=20.8,sz=9.55)
para(X,672,U,'Node.js '+bench['node']+' trên Windows x64, bỏ 3 lô khởi động. Mỗi giá trị là thời gian một lần tính, lấy từ thời gian lô chia số lần. Chỉ đo mã Node.js, chưa đo tốc độ khung hình 3D hay độ trễ mạng.',9.65,13.5,fill=gray,end=728)
link(X,748,'Shao, Hightower và Schindel (2022) · Đánh giá độ tin cậy digital twin','cred',9)
foot('Chạy pnpm test, pnpm run audit và pnpm run bench. Máy khác có thể cho thời gian khác.')

page(15,'13  /  Góc nhìn khách hàng giả lập','Có nên đưa vào vận hành ngay?',
    'Đề xuất của khách hàng giả định là cho thử song song trong một khu, chỉ đọc dữ liệu. Trước khi đổi cách chia ca cần biết bàn có sẵn hay không, ai đủ kỹ năng và sai số mô hình ở ngày cao điểm.')
sub(149,'Những câu hỏi có thể làm đổi quyết định')
for i,(who,question,answer) in enumerate([
    ('Trưởng kho','Có chắc chuyển một người là đủ?','P95 chờ lấy tăng thêm khoảng 10,3 phút trong B. Cần xác nhận kỹ năng, bàn trống, thời gian đổi nhiệm vụ và lịch nghỉ.'),
    ('Vận tải','Xe thiếu chỗ hay đơn ra muộn?','Xe đạt tối đa 59/68 đơn. Cần đo cả thể tích, khối lượng, tuyến và lịch chốt thật. Chưa có căn cứ mua xe lớn.'),
    ('Tài chính','Tránh 121 đơn trễ tiết kiệm bao nhiêu?','Chưa có đơn giá phạt, chi phí bàn, thời gian đào tạo và lỗi gói. Giữ 156 giờ công danh nghĩa chưa chứng minh lợi nhuận.'),
    ('Nhân viên','Có dùng đường đi để chấm hiệu suất?','Đường đi là nội suy. Không dùng để đánh giá cá nhân. Khi thử, thay mã nhân viên bằng mã giả và báo cáo theo nhóm.')]):
    top=182+i*70
    text(X,top,who,10.1,'B',teal)
    text(X+103,top,question,10.8,'B',ink,limit=U-103)
    para(X+103,top+19,U-103,answer,9.8,13.45,end=top+61)
    line(X,top+58,W-X,top+58,hair,.5)
sub(472,'Đề xuất tiêu chí nghiệm thu thử','Chưa được phê duyệt')
para(X,497,U,'Tách ít nhất 10 ca hiệu chỉnh và 10 ca kiểm tra khác. Bao gồm ngày thường và ngày cao điểm. Chốt tham số trước khi mở tập kiểm tra. Tăng mẫu khi biến thiên lớn.',10.1,14.4,end=551)
for i,(n,s) in enumerate([
    ('Dữ liệu','Khớp tổng đơn và sản phẩm sau đối soát ngoại lệ. Ít nhất 99% đơn đã xuất có đủ mốc cần so. Không còn trùng mã xung đột chưa xử lý.'),
    ('Mô hình','Ít nhất 8/10 ca kiểm tra có sai số tỷ lệ đúng hạn không quá 2 điểm phần trăm và sai số P95 chờ gói không quá 5 phút.'),
    ('Sử dụng','Trưởng ca tìm đúng 5/5 hồ sơ thử, gồm mã đơn, thời điểm chốt và lần quét cuối trong 2 phút mỗi hồ sơ.'),
    ('Hoàn tác','Nếu dữ liệu cũ, lỗi gói hoặc việc tồn vượt ngưỡng đã thống nhất, dừng đề xuất và quay lại quy trình đang dùng.')]):
    top=556+i*55
    text(X,top,n,10,'B',ink)
    para(X+89,top,U-89,s,9.95,13.8,end=top+50)
foot('Tình huống mô phỏng để luyện phản biện. Các ngưỡng là đề xuất của dự án, chưa có ký nghiệm thu.')
# P16

page(16,'14  /  Góc nhìn sinh viên phụ trách','Bảo vệ đồ án trong bảy phút',
    'Lời mở đề xuất. Em muốn giải thích vì sao một kho đã hoàn thành mọi đơn nhưng vẫn trễ hạn. Em sẽ mở một đơn, kiểm tra mốc chốt xe và thử phương án khác với cùng đầu vào.')
sub(153,'Trình tự thao tác trực tiếp')
for i,(time,title,desc) in enumerate([
    ('00:00','Xác định câu hỏi','Chỉ nguồn dữ liệu mô phỏng, năm khu và hạn xuất. Tách giờ rời kho khỏi giờ giao đến khách.'),
    ('00:40','Đọc bản đồ nhiệt','So số lần quét, lượt qua ước tính và thời gian chờ. Mỗi màu chỉ có ý nghĩa khi đọc đúng đơn vị.'),
    ('01:25','Tua đến 11:14:06','Mở đỉnh chờ gói. Giải thích vì sao 187 đơn trong hàng chưa đồng nghĩa 187 đơn bị trễ.'),
    ('02:05','Lần theo DH-00865','Mở bảng chốt xe trong Phân tích. Kiểm tra trạng thái lúc 11:58 và 9 giây lỡ chuyến kế tiếp.'),
    ('03:05','Thay đổi từng yếu tố','Thử tăng tải xe và thêm người lấy trước khi chuyển một người sang bàn thứ năm.'),
    ('04:15','Chọn mục tiêu','Mở Phân bổ 13 người. So 8+5 FIFO với 8+5 CAP80, rồi giải thích tiêu chí phá hòa.'),
    ('05:05','Điều chuyển và giới hạn','Chọn Thử giữa ca lúc 10:38, bàn giao 10 phút. So EDD và CAP80. Nêu phản ví dụ ở tải 150% tại trang 20.'),
    ('06:35','Kết luận có điều kiện','Đề nghị thử ở chế độ đọc. Nêu dữ liệu cần thu và giới hạn hiện nay trước khi dừng ở phút thứ bảy.')]):
    y=186+57*i
    if i<7:line(X+62,y+10,X+62,y+67,hair,1.4)
    circle(X+62,y+7,3,teal if i<7 else amber)
    text(X,y,time,10.5,'M',teal)
    text(X+82,y,title,10.65,'B',ink)
    para(X+82,y+17,U-82,desc,9.8,13.4,end=y+51)
note(651,'Phần sinh viên phải tự giải thích',
     'Tự chạy lại mã và tính tay một đơn. Công khai việc dùng AI hỗ trợ phân tích, lập trình, viết tài liệu và kiểm thử theo yêu cầu của học phần. Không trình bày dữ liệu tự sinh như một cuộc khảo sát kho thật.',kind='blue',h=84)
link(X,755,'Mở ứng dụng đang chạy cục bộ','app',9.2)
text(W-X,755,'Thiếu WebGL vẫn có thể dùng sơ đồ 2D.',9.2,'D',gray,'r')
foot('Kịch bản chi tiết, mười câu hỏi phản biện và phương án dự phòng nằm trong docs/BAO-VE.md.')

page(17,'15  /  Góc nhìn học thuật giả lập','Hội đồng sẽ trừ điểm ở đâu?',
    'Phiếu chấm giả định theo góc nhìn giảng viên PGS.TS. Thang điểm tự xây dựng chỉ dành cho nguyên mẫu KhoTwin. Đây không phải điểm của một trường hoặc nhận xét của chuyên gia đã tham gia chấm.')
rect(X,154,U,83,navy,None,5)
text(X+16,168,'8,4 / 10',26.5,'B',aqua)
text(X+18,205,'84 trên 100 điểm',9.2,'D','#D1E1E9')
line(X+157,169,X+157,220,'#496273')
para(X+178,170,U-194,'Điểm mạnh là truy được kết quả đến từng sự kiện. Khoảng trống lớn nhất là bằng chứng cho thấy mô hình phản ánh đúng một kho đang vận hành.',10.45,15.1,'D',paper,end=228)
rubric=[
    ('Bài toán và quyết định',9,10,'Ràng buộc rõ. Thiếu chi phí trễ theo dịch vụ.'),
    ('Dữ liệu và nghiệp vụ',12,15,'Có đặc tả CSV. Thiếu đơn đa ô và tồn thật.'),
    ('Mô hình và thuật toán',18,20,'Có chốt xe. Thiếu đệm hữu hạn và lịch nghỉ.'),
    ('Kiến trúc phần mềm',13,15,'Tách lớp tốt. Thiếu đồng bộ và phân quyền.'),
    ('Trải nghiệm sử dụng',14,15,'Đủ thao tác. Chưa quan sát người dùng tại kho.'),
    ('Kiểm chứng và thử nghiệm',12,15,'Tái lập được. Chưa thử trên ca thực giữ riêng.'),
    ('Khả năng chuyển giao',6,10,'Có lộ trình. Chưa có đối tác nghiệm thu.')]
assert sum(r[1] for r in rubric)==84 and sum(r[2] for r in rubric)==100
table(260,['Tiêu chí','Điểm','Nhận xét và lý do trừ'],[[title,f'{n}/{m}',s] for title,n,m,s in rubric],
    [151,58,302],rowh=29.6,sz=9.45,head=8.9,align='lcl')
sub(524,'Ba câu hỏi có thể thay đổi đánh giá')
for i,(q0,ans) in enumerate([
    ('1. Hơn một nghìn lần chạy có chứng minh được độ chính xác?','Ba thí nghiệm dùng 90 bộ đơn nền giả lập. Chạy lặp trên cùng nhu cầu giúp so sánh các phương án. Cần ca thật tách riêng để đánh giá độ đúng.'),
    ('2. Có thể giảm P95 bằng cách để lại những đơn khó?','Có. Vì vậy phải báo cả số đơn chưa xuất. Thuật toán xếp hạng xét việc còn mở trước khi dùng P95 của đơn đã hoàn tất.'),
    ('3. Muốn tiến gần 9 điểm thì nên bổ sung gì trước?','Đo sai số trên ca thật, thêm ràng buộc gây sai số lớn nhất và thử thao tác với trưởng ca. Chất lượng bằng chứng quyết định mức cải thiện.')]):
    block(554+76*i,q0,ans,sz=10.0,end=625+76*i)
foot('Nhận xét giả lập cho mục đích học tập. Bằng chứng mới có thể làm thay đổi đánh giá.')

page(18,'16  /  Lộ trình và nguồn','Từ mô phỏng đến thử nghiệm tại kho',
    'Bước đầu tiên là chọn một khu có thể đối soát được dữ liệu. Mỗi giai đoạn bên dưới có điều kiện kết thúc cụ thể. Duy trì quyền quyết định của trưởng ca trong suốt quá trình thử.')
for i,(key,title,desc) in enumerate([
    ('01','Chuẩn hóa và đối soát','Ánh xạ mã nguồn, múi giờ, vị trí, giờ nhận dữ liệu và lý do sửa. Ẩn danh nhân viên. Kết thúc bằng bảng độ phủ cùng danh sách ngoại lệ đã xử lý.'),
    ('02','Hiệu chỉnh, sau đó khóa tham số','Đo thời gian lấy, gói, nghỉ và sức chứa đệm. Kiểm tra trên ca giữ riêng. Nếu sai số vượt mục tiêu, ghi nguyên nhân và lặp lại bằng dữ liệu kiểm tra mới.'),
    ('03','Đồng bộ chỉ đọc','Bắt đầu bằng tệp OMS/WMS và lịch xe TMS/YMS. Chỉ bổ sung OPC UA hoặc MQTT khi có quyền đọc dữ liệu thiết bị. Báo độ mới, sự kiện muộn và gián đoạn.'),
    ('04','Chạy song song và quyết định','Lưu nhật ký gốc tách khỏi các phiên giả định. Khi cần nhiều ca, cân nhắc PostgreSQL và API đọc. So đơn trễ, việc mở, lỗi gói và tăng ca trước khi chọn phương án.')]):
    top=151+i*75
    text(X,top+1,key,17.3,'B',teal)
    block(top,title,desc,x=X+46,w=U-46,sz=10.0,end=top+71)
sub(456,'Tài liệu và phạm vi sử dụng','Liên kết nhấn được')
for i,(title,key,desc) in enumerate([
    ('Trạm Sạc Kỹ Sư · Vibe coding Digital Twin 3D cho nhà kho','article','Bài giới thiệu ngày 25/11/2026, cập nhật 05/12/2026. Cảm hứng cho bài toán.'),
    ('CrateOS · Warehouse Twin demo','crate','Quan sát bố cục, phát lại, đợt và bản đồ nhiệt. Không dùng mã hay tài sản của demo.'),
    ('NIST · Digital Twins for Advanced Manufacturing','nist','Đối chiếu vai trò đồng bộ và phạm vi của mô hình số.'),
    ('G. Shao, J. Hightower, W. Schindel · Credibility Consideration (2022)','cred','Phân biệt kiểm chứng phần mềm, xác nhận mô hình và xem xét bất định.'),
    ('GS1 · Electronic Product Code Information Services','epcis','Tham khảo cấu trúc sự kiện. Dự án chưa triển khai chuẩn EPCIS.')]):
    y=485+i*37
    link(X,y,title,key,9.55)
    text(X,y+16,desc,9.05,'R',gray,limit=U)
text(X,675,'Sean Mann và Dean Abramson · The Spatial Age, ấn bản 2, 2026',9.8,'D',ink)
para(X,692,U,'Tài liệu có trong thư mục dự án. Đối chiếu trang in 23, 89, 91, 134 về mô hình cập nhật, tích hợp và hệ tọa độ. Sách không được đóng gói lại trong bản bàn giao.',9.1,12.8,fill=gray,end=731)
link(X,747,'Three.js · OrbitControls','three',9.4)
link(X+153,747,'OPC Foundation · OPC UA','opc',9.4)
link(X+321,747,'MQTT.org','mqtt',9.4)
text(X,769,'Mở README.md để chạy lại. Dữ liệu và chương trình đối soát nằm trong output/experiments và scripts.',8.9,'D',teal,limit=U)
foot('KhoTwin 1.0  /  Tự dựng hình và dữ liệu. Chưa phát lệnh đến bất kỳ thiết bị kho nào.')

page(19,'17  /  Mở rộng · Quyết định giữa ca','Nếu đến 10:38 mới điều chuyển thì sao?',
    'Tới 10:38:00, 850 đơn đã phát hành và 151 đơn chờ bàn đóng gói. Trưởng ca chỉ có thể thay đổi những việc chưa giao. Mọi phương án dùng cùng nhu cầu giả lập của phần còn lại trong ngày.')
metrics(157,[('sự kiện được giữ nguyên',num(trial_audit['originalEvents']),ink),
    ('đơn hết chuyến kịp hạn','35',rust),('bàn 5 có thể hoạt động',stamp(trial_audit['firstDesk']),teal)])
block(243,'Những gì trưởng ca còn thay đổi được',
    'Giữ nguyên công việc đã nhận và xe đã chốt. Đổi quy tắc từ 10:38:01. Nếu chọn điều chuyển, NV-09 trả lượt lấy lúc 10:38:38 rồi bàn giao 10 phút. Trong lúc chuyển việc, chỉ 8 người lấy và 4 người gói có thể nhận việc.',sz=10.05,end=321)
sub(330,'Sáu cách xử lý cùng một tình huống','Hạn tính lúc xe rời kho')
six=[r for r in trial_sample if r['load_pct']=='100' and r['decision']=='10:38:00' and r['handover_s'] in ('','600')]
assert [int(r['late']) for r in six]==[121,35,80,90,35,63]
table(358,['Lấy + gói','Quy tắc','Trễ','Tránh trễ','Đúng hạn','P95 chờ gói','P95 toàn trình'],[
    ['8 + 5' if r['handover_s'] else '9 + 4',r['policy'].upper(),r['late'],r['rescued'],num(r['sla_pct'],2)+'%',
    minute(r['p95_pack_s'])+' phút',minute(r['p95_lead_shipped_s'])+' phút'] for r in six],
    [68,65,45,68,76,92,97],rowh=23.8,sz=9.55,align='llrrrrr',high=(4,))
para(X,538,U,'“Tránh trễ” là đơn trễ ở A chuyển sang đúng hạn. Cả sáu phương án đều xuất hết đơn, không phát sinh đơn trễ mới trong ca này. 35 đơn đã xuất trễ hoặc hết chuyến có thể kịp hạn trước khi quyết định có hiệu lực.',9.65,13.3,fill=gray,end=595)
block(600,'Nếu chỉ cần giảm số trễ, có nhất thiết mở bàn 5?',
    'Hai cách dùng EDD đều còn 35 đơn trễ, chạm mức thấp nhất có thể theo lịch xe. Mở bàn 5 giúp P95 toàn trình giảm thêm 26,8 phút. Với cùng 8 + 5, CAP80 nhanh hơn EDD khoảng 5 phút ở P95 nhưng còn thêm 28 đơn trễ.',sz=10.1,end=678)
note(686,'Kiểm tra DH-00865 trong Kịch bản → Thử giữa ca',
    'Chọn 10:38:00, bàn giao 10 phút, 8 + 5 CAP80. Mở Đối chiếu từng đơn, tìm DH-00865. Đơn rời lúc 12:00, so với 12:40 ở A và 11:40 khi áp dụng B từ đầu ca. Lúc ra quyết định, đơn này chưa phát hành.',kind='blue',h=88,sz=10.05)
foot('Nguồn  /  giua-ca-mau.csv, don-1038.csv và nhat-ky-1038.csv. Mô phỏng biết trước danh sách đơn.')

page(20,'18  /  Mở rộng · Kiểm tra độ ổn định','Khi nào đổi thứ tự lại làm tăng trễ?',
    'Giữ mốc 10:38 và bàn giao 10 phút, dùng 30 bộ đơn mới, 3 mức tải và 6 phương án. Mỗi mức tải sử dụng cùng đơn, hạn và lịch xe cho cả sáu phương án. Tổng cộng 540 lượt chạy ghép cặp.')
sub(154,'Tỷ lệ đúng hạn trung bình của 30 ca','Quyết định từ 10:38')
plan_codes=['fifo_stay','edd_stay','cap80_stay','fifo_600','edd_600','cap80_600']
table(183,['Mức tải','9+4 FIFO','9+4 EDD','9+4 CAP80','8+5 FIFO','8+5 EDD','8+5 CAP80'],
    [[str(load)+'%']+[num(trial_agg[load,k]['avg_sla_pct'],2)+'%' for k in plan_codes] for load in [100,120,150]],
    [61,72,72,80,72,72,82],rowh=28,sz=9.65,head=8.6,high=(2,),highlight=sand)
para(X,306,U,'Ở tải 100%, cả hai cách dùng EDD chạm mức trễ tối thiểu theo lịch xe trong 29/30 ca. Khi lượng đơn tăng thêm 50%, 8+5 EDD làm số trễ tăng từ 104 đến 160 đơn so với A ở cả 30 ca.',10,14.1,end=365)
sub(373,'Tách đơn được lợi và đơn bị ảnh hưởng','Tải 150% · Bình quân mỗi ca')
table(400,['Sau khi chuyển','Tránh trễ','Trễ mới','Thay đổi ròng','Tồn cuối ca','P95 toàn trình'],[
    [code.split('_')[0].upper(),num(r['avg_rescued'],1),num(r['avg_new_late'],1),
     ('+' if float(r['avg_new_late'])>float(r['avg_rescued']) else '')+num(float(r['avg_new_late'])-float(r['avg_rescued']),1),
     num(r['avg_open'],1),num(r['avg_p95_lead_min'],1)+' phút'] for code in plan_codes[3:] for r in [trial_agg[150,code]]],
     [102,69,62,96,78,104],rowh=26,sz=9.5,high=(0,))
para(X,515,U,'Thay đổi ròng bằng số đơn trễ mới trừ số đơn tránh trễ, đối chiếu từng mã với A. Số âm nghĩa là ít đơn trễ hơn. P95 chỉ tính đơn đã xuất. Cả ba cách đều còn trung bình hơn 337 đơn khi hết ca.',9.65,13.5,fill=gray,end=570)
note(579,'Phản ví dụ ở tải 150% của ca trình diễn',
    'Khi chuyển người và dùng CAP80, 138 đơn tránh trễ nhưng 17 đơn khác bắt đầu trễ. Chẳng hạn DH-00706 có hạn 11:32:05. Xe chở đơn chuyển từ 11:00 sang 11:40. Cần theo dõi từng nhóm dịch vụ bên cạnh tổng số trễ.',kind='amber',h=87,sz=10)
block(686,'Khuyến nghị cho trưởng ca',
    'Ở tải thường, thử EDD nếu ưu tiên đúng hạn và có thể chấp nhận thời gian xử lý dài hơn. Khi quá tải nặng, cần xem lại công suất, chia đợt và cam kết. Kết quả phụ thuộc nhu cầu đã giả định, chưa thể dự báo các đơn tương lai của kho thật.',sz=10.2,end=774)
foot('Nguồn  /  giua-ca-tong-hop.csv và don-1038-tai-150.csv. Seed 20280001–20280030 tách khỏi hai đợt trước.')
pilot=json.loads((OUT/'pilot'/'bien-ban.json').read_text(encoding='utf-8-sig'))
tests=[r for r in pilot['rows'] if r['split']=='test']
assert pilot['origin']=='sample' and pilot['valid']==20 and pilot['passed']==6 and pilot['status']=='fail'
assert len(tests)==10 and tests[-1]['score']['deltaSeconds']==-1637
page(21,'19  /  Mở rộng · Thử quy trình đối soát','Đủ dữ liệu vẫn có thể sai ở ca cao điểm',
    'Đây là phép thử phần mềm bằng 20 nhật ký giả lập. Mô hình A giữ nguyên 4 bàn gói. Các nhật ký cao điểm chỉ bố trí 3 bàn. Dùng 10 ca tham chiếu để xem sai lệch và 10 ca giữ riêng để tính kết quả.')
metrics(155,[('ca qua đối soát dữ liệu','20 / 20',teal),('ca kiểm tra đạt cả hai ngưỡng','6 / 10',rust),
    ('ca cao điểm đạt trong nhóm thử','0 / 4',rust)])
sub(240,'Sai lệch trên 10 ca kiểm tra','Mô hình A trừ đối chiếu')
def change(v,d=0):
    return ('+' if v>0 else '')+num(v,d)
table(266,['Mã ca','Mức tải','Đến hạn','Đúng hạn gốc','Mô hình A','Lệch (điểm %)','Lệch P95 gói'],[
    [r['id'],'Cao điểm' if r['load']=='peak' else 'Thường',num(r['due']),
     num(r['score']['observedRate'],2)+'%',num(r['score']['modelRate'],2)+'%',
     change(r['score']['deltaPp'],2),change(r['score']['deltaSeconds'])+' s'] for r in tests],
    [53,64,55,84,78,88,89],rowh=20,sz=9.2,head=8.7,align='llrrrrr')
para(X,503,U,'Ngưỡng đề xuất yêu cầu ít nhất 8 trong 10 ca có sai số tuyệt đối không quá 2 điểm phần trăm về tỷ lệ đúng hạn và 300 giây về P95 chờ gói. Cả 6 ca thường đạt. Cả 4 ca cao điểm vượt hai giới hạn.',9.8,13.8,fill=gray,end=550)
note(559,'Vì sao khách hàng nên yêu cầu xem ca KT-10?',
    'Mô hình dự kiến 299 trong 316 đơn đúng hạn, nhật ký chỉ có 248. P95 chờ gói trong mô hình là 2.261 giây, trong nhật ký là 3.898 giây. Mô hình đánh giá thấp thời gian chờ tới 27 phút 17 giây. Cần đo số bàn thực sự có người trước khi thử lại.',kind='amber',h=87,sz=10.0)
block(663,'Tự kiểm tra trong ứng dụng',
    'Chọn Dữ liệu mô phỏng → Kiểm tra 20 ca → Chạy 20 ca mẫu. Bấm KT-10 để xem từng con số và phát lại. Với dữ liệu khác, nạp bảng đối soát cùng 20 nhật ký. Tệp sai tổng hoặc dùng lại bộ đơn sẽ chặn đánh giá. Các ngưỡng trên chưa được khách hàng phê duyệt.',sz=10.1,end=744)
link(X,758,'Xem tiêu chí khách hàng',15,9.2)
link(W-X,758,'Mở ứng dụng cục bộ','app',9.2,'r')
foot('Nguồn  /  output/pilot/ket-qua.csv và bien-ban.json. 20 ca này nằm ngoài ba thí nghiệm ghép cặp.')
assert page_no==pages
c.save()
print(PDF,PDF.stat().st_size,'bytes',page_no,'pages')
if warnings:
    for item in warnings:print('CHECK',item)
    raise SystemExit(1)
# End
