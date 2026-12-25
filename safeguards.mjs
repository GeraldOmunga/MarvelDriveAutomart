export function safeguards(db){
 db.exec(`
 PRAGMA busy_timeout=5000;
 BEGIN IMMEDIATE;
 CREATE INDEX IF NOT EXISTS order_dates ON orders(item,state,start,end);
 CREATE INDEX IF NOT EXISTS purchases ON orders(buyer,state);
 CREATE INDEX IF NOT EXISTS sales ON orders(seller,state);
 CREATE INDEX IF NOT EXISTS vendor ON listings(owner,active);
 CREATE TABLE IF NOT EXISTS collection(uid TEXT,listing TEXT,kind TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(uid,listing,kind));
 CREATE TABLE IF NOT EXISTS order_events(order_id TEXT,actor TEXT,state TEXT,total INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS payment_refs(reference TEXT PRIMARY KEY,source TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 INSERT OR IGNORE INTO payment_refs(reference,source) SELECT upper(trim(ref)),id FROM orders WHERE ref IS NOT NULL;
 INSERT OR IGNORE INTO payment_refs(reference,source) SELECT upper(trim(json_extract(payload,'$.ref'))),reference FROM landing_requests WHERE json_extract(payload,'$.ref') IS NOT NULL;
 CREATE VIEW IF NOT EXISTS approved_inventory AS
 SELECT l.* FROM listings l JOIN moderation m ON l.id=m.id JOIN profiles p ON p.uid=l.owner
 WHERE l.active=1 AND p.blocked=0 AND m.removed=0 AND m.verified=1
 AND (json_extract(l.data,'$.g') NOT IN (0,1) OR (json_extract(l.data,'$.price')>0 AND json_extract(l.data,'$.hasPhoto')=1))
 AND (coalesce(json_extract(l.data,'$.photoCount'),json_extract(l.data,'$.hasPhoto'),0)=0 OR
 m.photos=(1<<coalesce(json_extract(l.data,'$.photoCount'),1))-1);
 CREATE VIEW IF NOT EXISTS remaining AS
 SELECT l.id,json_extract(l.data,'$.stock')-coalesce((SELECT sum(json_extract(o.data,'$.qty')) FROM orders o
 WHERE o.item=l.id AND o.state IN ('Confirmed','Paid')),0) units FROM listings l WHERE json_extract(l.data,'$.stock') IS NOT NULL;
 CREATE TRIGGER IF NOT EXISTS stock_request BEFORE INSERT ON orders WHEN
 json_extract(new.data,'$.qty')>(SELECT units FROM remaining WHERE id=new.item)
 BEGIN SELECT raise(ABORT,'Not enough stock.'); END;
 CREATE TRIGGER IF NOT EXISTS stock_confirmation BEFORE UPDATE OF state ON orders WHEN new.state='Confirmed' AND
 json_extract(new.data,'$.qty')>(SELECT units FROM remaining WHERE id=new.item)
 BEGIN SELECT raise(ABORT,'Not enough stock.'); END;
 CREATE TRIGGER IF NOT EXISTS validate_request BEFORE INSERT ON orders BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM approved_inventory WHERE id=new.item AND owner=new.seller)
 THEN raise(ABORT,'Listing unavailable.') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM orders WHERE item=new.item AND
 ((buyer=new.buyer AND state IN ('Requested','Quoted','Quote requested') AND start=new.start AND end=new.end)
 OR (state IN ('Confirmed','Paid') AND (json_extract(new.data,'$.item.g')=0 OR
 (json_extract(new.data,'$.item.g')=1 AND start<new.end AND end>new.start)))))
 THEN raise(ABORT,'Already requested or unavailable. Check your orders and dates.') END;
 END;
 CREATE TRIGGER IF NOT EXISTS confirm_inventory BEFORE UPDATE OF state ON orders WHEN new.state='Confirmed' BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM approved_inventory WHERE id=new.item) OR new.total<=0
 THEN raise(ABORT,'Listing unavailable.') END;
 END;
 CREATE TRIGGER IF NOT EXISTS record_order AFTER INSERT ON orders BEGIN
 INSERT INTO order_events(order_id,actor,state,total) VALUES(new.id,new.buyer,new.state,new.total);
 END;
 CREATE TRIGGER IF NOT EXISTS record_change AFTER UPDATE OF state ON orders BEGIN
 INSERT INTO order_events(order_id,state,total) VALUES(new.id,new.state,new.total);
 END;
 CREATE TRIGGER IF NOT EXISTS order_reference BEFORE UPDATE OF state ON orders WHEN new.state='Paid' BEGIN
 INSERT INTO payment_refs(reference,source) VALUES(upper(trim(new.ref)),new.id);
 END;
 CREATE TRIGGER IF NOT EXISTS direct_reference BEFORE UPDATE OF payload ON landing_requests WHEN json_extract(new.payload,'$.status')='paid' AND json_extract(old.payload,'$.status')='confirmed' BEGIN
 INSERT INTO payment_refs(reference,source) VALUES(upper(trim(json_extract(new.payload,'$.ref'))),new.reference);
 END;
 COMMIT;`)
}
