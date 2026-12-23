import { Link } from 'react-router-dom';
import { Panel } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <div className="page--narrow" style={{ margin: '40px auto' }}>
      <Panel kicker="LỖI ĐỊNH TUYẾN · 404" title="Không tìm thấy trang">
        <p className="prose">
          Đường dẫn này không tồn tại trong hệ thống RETAKE, hoặc bạn không có quyền truy cập.
        </p>
        <div className="row-wrap" style={{ marginTop: 18 }}>
          <Link to="/" className="btn btn-primary">Về trang chủ</Link>
          <Link to="/films" className="btn btn-ghost">Danh sách phim</Link>
        </div>
      </Panel>
    </div>
  );
}
