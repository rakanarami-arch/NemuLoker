export default function GuestChoice({label="Lanjut sebagai tamu"}:{label?:string}){
  return <form method="post" action="/api/guest"><button type="submit" className="secondary">{label}</button></form>;
}
